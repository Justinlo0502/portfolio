import type { ImageMetadata } from 'astro';

// Photo folders ------------------------------------------------------------------
// Drop pictures into photos/<section>/<slug>/ and they show up on that page at
// the next deploy. No frontmatter to edit. See photos/README.md.
//
//   photos/projects/fpga-synthesizer/IMG_2041.jpg   -> gallery on /projects/fpga-synthesizer/
//   photos/teams/hpvdt/cover.jpg                     -> the big photo at the top
//   photos/outside/jazz/captions.txt                 -> optional captions, one per line
//
// Order is by file name (phone photos are already in shooting order; prefix
// 01-, 02- to force an order). A file called cover.* becomes the cover; otherwise
// the first photo does, unless the write-up already sets `cover:`.

export type Section = 'projects' | 'teams' | 'outside';
// file: the photo's name in its folder, so a write-up that places it inline
// (<Figure src="...">) can keep it out of the gallery below.
export type Photo = { src: ImageMetadata; alt: string; caption?: string; file?: string };

const files = import.meta.glob<ImageMetadata>(
  '/photos/*/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true, import: 'default' },
);
// Team and club marks: any file whose name starts with "logo" in the folder,
// e.g. photos/outside/dragon-boat/logo.png or photos/outside/jazz/logo-skule-nite.png.
// They're shown as objects on the page (a coin, a record sleeve or label)
// instead of joining the gallery.
const logoFiles = import.meta.glob<ImageMetadata>(
  '/photos/*/*/logo*.{svg,png,webp,jpg,jpeg,SVG,PNG,WEBP,JPG,JPEG}',
  { eager: true, import: 'default' },
);
const isLogo = (name: string) => /^logo/i.test(name);
export function folderLogos(section: Section, slug: string): ImageMetadata[] {
  const dir = `/photos/${section}/${slug}/`;
  return Object.keys(logoFiles).filter((p) => p.startsWith(dir) && isLogo(p.slice(dir.length))).sort().map((p) => logoFiles[p]);
}

const captionFiles = import.meta.glob<string>('/photos/*/*/captions.txt', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const stem = (name: string) => name.replace(/\.[^.]+$/, '');
const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare;

// captions.txt: "IMG_2041.jpg: Rev B, first power-on". The extension is optional,
// so a caption still matches after a HEIC photo is converted to JPG. A line with
// nothing after the colon is a photo with no caption yet, and the order of the
// lines is the order of the photos (anything not listed follows, by file name).
// Lines starting with # are notes and never show.
function readCaptions(text = '') {
  const map = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([^:#=\s][^:=]*?)\s*[:=]\s*(.*?)\s*$/);
    if (m) map.set(stem(m[1]).toLowerCase(), m[2]);
  }
  return map;
}

// A descriptive file name doubles as the caption: "02-first-power-on.jpg" ->
// "First power on". Camera names (IMG_2041, PXL_2024..., DSC0001) get none.
function captionFromName(name: string) {
  const s = stem(name).replace(/^\d+[-_ .]+/, '');
  if (!s || s.toLowerCase() === 'cover') return undefined;
  if (/^(img|dsc[nf]?|pxl|mvimg|photo|image|screenshot|whatsapp|signal|gopr|dji|p)[-_ ]?\d/i.test(s)) return undefined;
  if (/^[\d\s_\-.]+$/.test(s) || !/[a-z]/i.test(s)) return undefined;
  // Event and camera codes (CDBC2025-DAY4-ENP-1-60, Frosh2T4_01, open2k) aren't
  // captions: a real one has at least one plain word that isn't all capitals.
  if (!s.split(/[-_\s.()]+/).some((w) => /^[A-Za-z]{3,}$/.test(w) && w !== w.toUpperCase())) return undefined;
  const words = s.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function folderPhotos(section: Section, slug: string, title: string) {
  const dir = `/photos/${section}/${slug}/`;
  const captions = readCaptions(captionFiles[`${dir}captions.txt`]);
  const listed = [...captions.keys()];
  const rank = (name: string) => {
    const i = listed.indexOf(stem(name).toLowerCase());
    return i < 0 ? Infinity : i;
  };
  const all = Object.keys(files)
    .filter((p) => p.startsWith(dir))
    .map((p) => p.slice(dir.length))
    .filter((name) => !isLogo(name))
    .sort((a, b) => rank(a) - rank(b) || byName(a, b))
    .map((name, i) => {
      const own = captions.get(stem(name).toLowerCase());
      const caption = (own === undefined ? captionFromName(name) : own) || undefined;
      return { name, src: files[dir + name], caption, alt: caption ?? `${title}, photo ${i + 1}` };
    });
  const coverFile = all.find((f) => stem(f.name).toLowerCase() === 'cover');
  const strip = ({ name, ...photo }: (typeof all)[number]): Photo => ({ ...photo, file: name });
  return { cover: coverFile && strip(coverFile), photos: all.filter((f) => f !== coverFile).map(strip) };
}

// Merge a folder into an entry: the folder fills in a missing cover, and its
// photos follow any hand-captioned `gallery:` / `photos:` from the frontmatter.
export function withFolder<
  E extends { id: string; data: { cover?: ImageMetadata; coverAlt?: string } },
  K extends keyof E['data'],
>(section: Section, entry: E, title: string, listKey: K): E {
  const { cover, photos } = folderPhotos(section, entry.id, title);
  if (!cover && !photos.length) return entry;
  const data = { ...entry.data } as E['data'];
  let rest = photos;
  if (!data.cover) {
    const pick = cover ?? rest[0];
    if (pick) {
      data.cover = pick.src;
      data.coverAlt ??= pick.caption ?? title;
      if (!cover) rest = rest.slice(1);
    }
  }
  const own = (data[listKey] as Photo[] | undefined) ?? [];
  (data as any)[listKey] = [...own, ...rest];
  return { ...entry, data };
}

// Photos a write-up already shows inline (<Figure src="IMG_1.jpg" />) don't
// repeat in the gallery at the bottom of the page.
export function notInline<P extends { file?: string }>(photos: P[], body = ''): P[] {
  return photos.filter((p) => !p.file || !body.includes(`"${p.file}"`));
}
