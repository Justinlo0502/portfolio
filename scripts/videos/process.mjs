// Process videos dropped into photos/<section>/<slug>/.
// Run by .github/workflows/process-videos.yml after every upload; Justin never
// runs this by hand. For each new video it:
//   1. shrinks it to a small silent web loop (<name>.mp4: H.264, 720p, 30 fps,
//      no sound, at most 60 s, location and camera metadata stripped, iPhone HDR
//      turned into normal colour so it isn't washed out),
//   2. asks Claude to look at a few frames and write a short title, added to the
//      folder's captions.txt (skipped if ANTHROPIC_API_KEY isn't set),
//   3. records the clip's size in the folder's clips.json, which is what makes it
//      show up on the page (src/photos.ts),
//   4. removes the original upload.
// Usage: node scripts/videos/process.mjs [repo root]   (default: current folder)

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] ?? '.');
const PHOTOS = path.join(ROOT, 'photos');
const VIDEO = /\.(mov|mp4|m4v|webm|mkv|avi|3gp|hevc)$/i;
const MAX_SIDE = 1280;
const MAX_SECONDS = 60;
const MODEL = 'claude-opus-5-5';

const run = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
const stem = (name) => name.replace(/\.[^.]+$/, '');

function probe(file) {
  const out = JSON.parse(run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]));
  const v = out.streams.find((s) => s.codec_type === 'video');
  if (!v) throw new Error('no video stream');
  const [n, d] = String(v.avg_frame_rate || v.r_frame_rate || '30/1').split('/').map(Number);
  return {
    width: v.width,
    height: v.height,
    fps: d ? n / d : 30,
    seconds: Number(out.format.duration) || 0,
    hdr: ['arib-std-b67', 'smpte2084'].includes(v.color_transfer),
  };
}

function encode(src, dest, info) {
  const filters = [];
  // iPhones film HDR (HLG / Dolby Vision) by default; browsers show it washed out
  // in a plain MP4, so map it to normal (SDR) colour first.
  if (info.hdr) {
    filters.push('zscale=t=linear:npl=100', 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv');
  }
  // Longest side at most 1280 px, even dimensions. ffmpeg has already applied the
  // phone's rotation, so iw/ih are the upright size.
  filters.push(`scale='if(gte(iw,ih),min(${MAX_SIDE},iw),-2)':'if(gte(iw,ih),-2,min(${MAX_SIDE},ih))'`);
  if (info.fps > 31) filters.push('fps=30');
  filters.push('format=yuv420p');
  run('ffmpeg', [
    '-v', 'error', '-y', '-i', src,
    '-t', String(MAX_SECONDS),
    '-vf', filters.join(','),
    '-an', '-sn', '-dn',
    '-map_metadata', '-1', '-map_chapters', '-1',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-profile:v', 'high',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-movflags', '+faststart',
    dest,
  ]);
}

function frames(file, seconds, dir) {
  const shots = [];
  for (const [i, at] of [0.1, 0.4, 0.7, 0.95].entries()) {
    const out = path.join(dir, `f${i}.jpg`);
    run('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.max(0, seconds * at - 0.05)), '-i', file, '-frames:v', '1', '-vf', 'scale=768:-2', '-q:v', '4', out]);
    if (fs.existsSync(out)) shots.push(fs.readFileSync(out).toString('base64'));
  }
  return shots;
}

let client;
async function titleFor(shots, section, slug) {
  if (!process.env.ANTHROPIC_API_KEY || !shots.length) return '';
  if (!client) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    client = new Anthropic();
  }
  const where = { projects: 'an engineering project', teams: 'a university design team', outside: 'a hobby' }[section] ?? section;
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system:
        "You write captions for Justin's portfolio site. Justin is a University of Toronto " +
        'electrical and computer engineering student. The captions sit under short, silent, ' +
        'looping clips, in a clean editorial magazine style.',
      messages: [{
        role: 'user',
        content: [
          ...shots.map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })),
          {
            type: 'text',
            text:
              `These are frames from one short video clip, in order. It goes on the page for ${where} called "${slug.replace(/-/g, ' ')}".\n` +
              'Write one caption for it: 2 to 7 words, sentence case, plain and specific about what is happening ' +
              '(like "Hitting the start line at dawn" or "First power-on of Rev B"). No quotes, no emoji, ' +
              'no hashtags, no full stop, no names of people. Reply with the caption only.',
          },
        ],
      }],
    });
    if (res.stop_reason === 'refusal') return '';
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ');
    return text.replace(/\s+/g, ' ').replace(/^["'“”‘’]+|["'“”‘’.]+$/g, '').trim().slice(0, 90);
  } catch (err) {
    console.warn(`  could not get a title: ${err.message}`);
    return '';
  }
}

function addCaption(dir, name, title) {
  const file = path.join(dir, 'captions.txt');
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const key = stem(name).toLowerCase();
  const has = text.split(/\r?\n/).some((l) => {
    const m = l.match(/^\s*([^:#=\s][^:=]*?)\s*[:=]/);
    return m && stem(m[1]).toLowerCase() === key;
  });
  if (has) return false;
  const line = `${name}: ${title}`;
  const note = title ? '# Video: title written by Claude from the clip. Edit it freely.' : '# Video: write a caption after the colon, or leave it empty.';
  fs.writeFileSync(file, `${text}${text && !text.endsWith('\n') ? '\n' : ''}${note}\n${line}\n`);
  return true;
}

async function main() {
  if (!fs.existsSync(PHOTOS)) return console.log('No photos/ folder.');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clips-'));
  let done = 0;
  for (const section of fs.readdirSync(PHOTOS)) {
    const sdir = path.join(PHOTOS, section);
    if (!fs.statSync(sdir).isDirectory()) continue;
    for (const slug of fs.readdirSync(sdir)) {
      const dir = path.join(sdir, slug);
      if (!fs.statSync(dir).isDirectory()) continue;
      const listFile = path.join(dir, 'clips.json');
      const list = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : {};
      const todo = fs.readdirSync(dir).filter((f) => VIDEO.test(f) && !(f in list));
      if (!todo.length) continue;
      for (const name of todo) {
        const src = path.join(dir, name);
        const outName = `${stem(name)}.mp4`;
        console.log(`${section}/${slug}/${name}`);
        try {
          const info = probe(src);
          const work = path.join(tmp, 'out.mp4');
          encode(src, work, info);
          const out = probe(work);
          const shots = frames(work, out.seconds, tmp);
          const title = await titleFor(shots, section, slug);
          fs.rmSync(src);
          fs.copyFileSync(work, path.join(dir, outName));
          list[outName] = { width: out.width, height: out.height, seconds: Math.round(out.seconds * 10) / 10 };
          addCaption(dir, outName, title);
          const mb = (fs.statSync(path.join(dir, outName)).size / 1e6).toFixed(1);
          console.log(`  -> ${outName} ${out.width}x${out.height}, ${list[outName].seconds}s, ${mb} MB${info.seconds > MAX_SECONDS ? ` (cut to ${MAX_SECONDS}s)` : ''}`);
          console.log(`  title: ${title || '(none)'}`);
          done++;
        } catch (err) {
          console.error(`  failed: ${err.stderr || err.message}`);
          process.exitCode = 1;
        }
      }
      const sorted = Object.fromEntries(Object.keys(list).sort().map((k) => [k, list[k]]));
      fs.writeFileSync(listFile, JSON.stringify(sorted, null, 2) + '\n');
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Processed ${done} video(s).`);
}

await main();
