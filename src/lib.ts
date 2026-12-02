import { getCollection } from 'astro:content';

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
