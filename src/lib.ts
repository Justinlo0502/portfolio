import { getCollection } from 'astro:content';
import { lookFor, type Look } from './looks';

// Drafts show up while running `npm run dev`, never on the live site.
const visible = ({ data }: { data: { draft: boolean } }) => import.meta.env.DEV || !data.draft;

export async function getProjects() {
  const all = await getCollection('projects', visible);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getTeams() {
  const all = await getCollection('teams', visible);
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

export function formatRange(start: Date, end?: Date) {
  const f = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' });
  return `${f(start)} – ${end ? f(end) : 'Present'}`;
}

// Projects and teams together, newest first, each with its lookbook colour.
// The home page and every detail page use this so a project keeps the same
// colour everywhere.
export type LookEntry = {
  kind: 'project' | 'team';
  id: string;
  href: string;
  title: string;
  domain: 'hardware' | 'software' | 'both';
  sort: number;
  pin?: string;
  look: Look;
  index: number;
};

export async function getLookEntries(): Promise<LookEntry[]> {
  const projects = await getProjects();
  const teams = await getTeams();
  const raw = [
    ...projects.map((p) => ({ kind: 'project' as const, id: p.id, href: `/projects/${p.id}/`, title: p.data.title, domain: p.data.domain, sort: p.data.date.valueOf(), pin: p.data.look })),
    ...teams.map((t) => ({ kind: 'team' as const, id: t.id, href: `/teams/${t.id}/`, title: t.data.name, domain: t.data.domain, sort: t.data.start.valueOf(), pin: t.data.look ?? 'carbon' })),
  ].sort((a, b) => b.sort - a.sort);
  return raw.map((e, index) => ({ ...e, index, look: lookFor(index, e.pin) }));
}
