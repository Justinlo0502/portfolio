import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One folder per project in src/content/projects/<slug>/
//   index.mdx   -> the write-up (frontmatter below + body)
//   *.jpg/png   -> photos, referenced relatively (./cover.jpg)
const projects = defineCollection({
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      summary: z.string(),
      date: z.coerce.date(),
      // e.g. ['hardware', 'firmware', 'pcb', 'software']
      tags: z.array(z.string()).default([]),
      // Short "credits" line, magazine style: role, tools, collaborators.
      role: z.string().optional(),
      tools: z.array(z.string()).default([]),
      cover: image(),
      coverAlt: z.string(),
      gallery: z
        .array(z.object({ src: image(), alt: z.string(), caption: z.string().optional() }))
        .default([]),
      // Videos live on YouTube / Vimeo / Cloudflare Stream; paste the share URL.
      videos: z
        .array(z.object({ url: z.string().url(), title: z.string().optional() }))
        .default([]),
      links: z
        .array(z.object({ label: z.string(), url: z.string().url() }))
        .default([]),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
    }),
});

export const collections = { projects };
