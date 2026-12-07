import type { ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';
import { lookFor, type Look } from './looks';
import { withFolder, folderLogos, folderPhotos } from './photos';

// Drafts show up while running `npm run dev`, never on the live site.
const visible = ({ data }: { data: { draft: boolean } }) => import.meta.env.DEV || !data.draft;

export async function getProjects() {
  const all = (await getCollection('projects', visible)).map((p) => withFolder('projects', p, p.data.title, 'gallery'));
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

// Board covers: photos/teams/<team>/nexus/<board>/cover.* (a photo of the real board).
const boardCovers = import.meta.glob<ImageMetadata>('/photos/teams/*/nexus/*/cover.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', { eager: true, import: 'default' });
export async function getBoards(team?: string) {
  const all = (await getCollection('boards', visible)).filter((b) => !team || b.data.team === team).map((b) => {
    const key = Object.keys(boardCovers).find((k) => k.startsWith(`/photos/teams/${b.data.team}/nexus/${b.id}/cover.`));
    return { ...b, cover: key ? boardCovers[key] : b.data.cover, href: `/teams/${b.data.team}/${b.id}/` };
  });
  return all.sort((a, b) => a.data.order - b.data.order);
}

export async function getTeams() {
  const boards = await getBoards();
  const all = (await getCollection('teams', visible)).map((t) => withFolder('teams', t, t.data.name, 'gallery')).map((t) => {
    // A team's boards (src/content/boards/) become its contributions, each linking to its own page.
    const mine = boards.filter((b) => b.data.team === t.id).map((b) => ({
      name: b.data.name, summary: b.data.summary, domain: b.data.domain, specs: b.data.specs,
      image: b.cover, imageAlt: b.data.coverAlt,
      links: [{ label: 'Read about it', url: b.href }, ...(b.data.repo ? [{ label: 'Repository', url: b.data.repo }] : [])],
    }));
    return mine.length ? { ...t, data: { ...t.data, contributions: mine } } : t;
  });
  return all.sort((a, b) => b.data.start.valueOf() - a.data.start.valueOf());
}

export async function getExperience() {
  const all = await getCollection('experience', visible);
  return all.sort((a, b) => b.data.start.valueOf() - a.data.start.valueOf());
}

export async function getJournal() {
  const all = await getCollection('journal', visible);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getOutside() {
  const all = (await getCollection('outside', visible)).map((o) => {
    // roll: every photo in the folder, cover included, in slideshow order.
    const { cover, photos } = folderPhotos('outside', o.id, o.data.title);
    const roll = [...(cover ? [cover] : []), ...o.data.photos, ...photos];
    return { ...withFolder('outside', o, o.data.title, 'photos'), logos: folderLogos('outside', o.id), roll };
  });
  return all.sort((a, b) => a.data.order - b.data.order);
}

export type Category = 'academic' | 'personal';
export function categoryOf(p: { data: { category?: Category; context?: string } }): Category {
  return p.data.category ?? (/personal/i.test(p.data.context ?? '') ? 'personal' : 'academic');
}

// Sections of the site, in navigation order.
export const SECTIONS = [
  { key: 'experience', label: 'Experience', href: '/experience/' },
  { key: 'teams', label: 'Design teams', href: '/teams/' },
  { key: 'academic', label: 'Academic', href: '/academic/' },
  { key: 'personal', label: 'Personal', href: '/personal/' },
  { key: 'outside', label: 'After hours', href: '/outside/' },
  { key: 'about', label: 'About', href: '/about/' },
] as const;
export type SectionKey = (typeof SECTIONS)[number]['key'];

// Most-used tools across a set of entries, for the summary chapters.
export function topTools(lists: string[][], n = 3) {
  const c = new Map<string, number>();
  lists.flat().forEach((t) => c.set(t, (c.get(t) ?? 0) + 1));
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([t]) => t);
}

export function formatRange(start: Date, end?: Date) {
  const f = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${f(start)} – ${end ? f(end) : 'Present'}`;
}

// Projects and teams together, newest first, each with its lookbook colour.
// The home page and every detail page use this so a project keeps the same
// colour everywhere.
export type LookEntry = {
  kind: 'project' | 'team' | 'experience';
  id: string;
  href: string;
  title: string;
  domain: 'hardware' | 'software' | 'both';
  sort: number;
  pin?: string;
  brand?: Omit<Look, 'name'> & { logoBg?: string };
  look: Look;
  index: number;
};

export async function getLookEntries(): Promise<LookEntry[]> {
  const projects = await getProjects();
  const teams = await getTeams();
  const jobs = await getExperience();
  const raw = [
    ...jobs.map((j) => ({ kind: 'experience' as const, id: j.id, href: `/experience/${j.id}/`, title: j.data.company, domain: j.data.domain, sort: j.data.start.valueOf(), pin: undefined as string | undefined, brand: j.data.brand })),
    ...projects.map((p) => ({ kind: 'project' as const, id: p.id, href: `/projects/${p.id}/`, title: p.data.title, domain: p.data.domain, sort: p.data.date.valueOf(), pin: p.data.look })),
    ...teams.map((t) => ({ kind: 'team' as const, id: t.id, href: `/teams/${t.id}/`, title: t.data.name, domain: t.data.domain, sort: t.data.start.valueOf(), pin: t.data.look ?? 'moss' })),
  ].sort((a, b) => b.sort - a.sort);
  // A company with its own colours (`brand:` in its frontmatter) wears them instead of a look.
  return raw.map((e, index) => ({ ...e, index, look: 'brand' in e && e.brand ? { name: e.id, ...e.brand } : lookFor(index, e.pin) }));
}
