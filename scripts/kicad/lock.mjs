// Encrypts a board's layer drawings so they can sit in this public repo and
// only open with a passcode (Board.astro, `locked` prop).
//
//   node scripts/kicad/lock.mjs <held-dir> <slug> "<passcode>"
//
// <held-dir> holds what extract.py wrote, kept OUT of the repo:
//   <held-dir>/<slug>.json, <held-dir>/<slug>/*.svg, optional <held-dir>/legend.json
// Output: public/locked/<slug>.bin (AES-256-GCM, key from PBKDF2-SHA256).
// Without the passcode the file is noise; a long passcode keeps it that way.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { webcrypto as crypto } from 'node:crypto';

const [dir, slug, pass] = process.argv.slice(2);
if (!dir || !slug || !pass) { console.error('usage: lock.mjs <held-dir> <slug> "<passcode>"'); process.exit(1); }
const meta = JSON.parse(readFileSync(join(dir, `${slug}.json`), 'utf8'));
const legendPath = join(dir, 'legend.json');
const legend = existsSync(legendPath) ? JSON.parse(readFileSync(legendPath, 'utf8')) : {};
const svgs = Object.fromEntries(meta.layers.map((l) => [l.file, readFileSync(join(dir, slug, l.file), 'utf8')]));
const plain = new TextEncoder().encode(JSON.stringify({ meta, legend, svgs }));

const ITER = 310000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const b64 = (u) => Buffer.from(u).toString('base64');
mkdirSync('public/locked', { recursive: true });
writeFileSync(`public/locked/${slug}.bin`, JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) }));
console.log(`public/locked/${slug}.bin: ${(data.length / 1024).toFixed(0)} KB encrypted`);
