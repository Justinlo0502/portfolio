import { getCollection } from 'astro:content';

// Drafts show up while running `npm run dev`, never on the live site.
export async function getProjects() {
  const all = await getCollection('projects', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}
