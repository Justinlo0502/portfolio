import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { LOOK_NAMES } from './looks';

// Shared bits ------------------------------------------------------------------

// What kind of engineering a piece of work is, shown as written in the page's
// meta line. Free text ("software", "hardware", "both", "ai engineering,
// software (full-stack)"...) so an edit can never break the build; waveFor()
// in looks.ts reads it to pick the background signal.
const domain = z.string();

// Magazine-style "credits": short label/value pairs, e.g. { label: 'MCU', value: 'STM32G4' }.
const specs = z.array(z.object({ label: z.string(), value: z.string() })).default([]);

// start/end trim a clip (seconds). quiet: plays muted on a loop, no controls,
// like a moving photo.
const videos = z
  .array(z.object({
    url: z.string().url(),
    title: z.string().optional(),
    start: z.number().optional(),
    end: z.number().optional(),
    quiet: z.boolean().default(false),
  }))
  .default([]);

// Full URLs for other sites, or a path starting with / for a page on this one.
const links = z.array(z.object({ label: z.string(), url: z.string().refine((u) => u.startsWith('/') || u.startsWith('#') || /^https?:\/\//.test(u), 'Use a full URL, a path starting with /, or a #section on the same page') })).default([]);

// Projects ---------------------------------------------------------------------
// One folder per project in src/content/projects/<slug>/
//   index.mdx   -> the write-up (frontmatter below + body)
//   *.jpg/png   -> photos, referenced relatively (./cover.jpg)
const projects = defineCollection({
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // Optional italic standfirst under the title, magazine style.
      deck: z.string().optional(),
      summary: z.string(),
      date: z.coerce.date(),
      // complete: finished and demoed. in-progress: being built. placeholder: a teaser only.
      status: z.enum(['complete', 'in-progress', 'placeholder']).default('complete'),
      domain,
      // Which tab it lives under. If left out, derived from `context`
      // ("Personal" means personal, anything else means academic).
      category: z.enum(['academic', 'personal']).optional(),
      // Free-form topic tags, e.g. ['fpga', 'pcb', 'embedded', 'web'].
      tags: z.array(z.string()).default([]),
      // Where it came from: a course, a hackathon, personal.
      context: z.string().optional(),
      // Set when the project was done for a team (see src/content/teams/).
      team: reference('teams').optional(),
      role: z.string().optional(),
      tools: z.array(z.string()).default([]),
      specs,
      // Photos are optional while drafting; add a cover before it goes live.
      cover: image().optional(),
      coverAlt: z.string().optional(),
      gallery: z
        .array(z.object({ src: image(), alt: z.string(), caption: z.string().optional() }))
        .default([]),
      // Videos live on YouTube / Vimeo / Cloudflare Stream; paste the share URL.
      videos,
      links,
      // Pin a colour field for this project's look (see src/looks.ts). Optional.
      look: z.enum(LOOK_NAMES).optional(),
      featured: z.boolean().default(false),
      draft: z.boolean().default(false),
    }),
});

// Teams ------------------------------------------------------------------------
// Student design teams and clubs: src/content/teams/<slug>/index.mdx
// Each team lists the boards/systems worked on as `contributions`. A contribution
// big enough for its own write-up can also be a project with `team: <slug>`.
const teams = defineCollection({
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/teams' }),
  schema: ({ image }) =>
    z.object({
      name: z.string(), // short name, e.g. "HPVDT"
      fullName: z.string(),
      summary: z.string(),
      role: z.string(),
      start: z.coerce.date(),
      end: z.coerce.date().optional(), // leave out while still on the team
      domain,
      look: z.enum(LOOK_NAMES).optional(),
      tools: z.array(z.string()).default([]),
      cover: image().optional(),
      coverAlt: z.string().optional(),
      contributions: z
        .array(
          z.object({
            name: z.string(),
            summary: z.string(),
            domain: domain.optional(),
            specs,
            image: image().optional(),
            imageAlt: z.string().optional(),
            links,
          }),
        )
        .default([]),
      gallery: z
        .array(z.object({ src: image(), alt: z.string(), caption: z.string().optional() }))
        .default([]),
      videos,
      links,
      draft: z.boolean().default(false),
    }),
});

// Boards -----------------------------------------------------------------------
// One page per circuit board of a team: src/content/boards/<slug>.mdx -> /teams/<team>/<slug>/.
// `boards` are the exploded views (src/data/boards/<slug>.json), oldest revision first.
// The cover is a photo of the real board: assets/teams/<team>/nexus/<slug>/cover.jpg
// wins, else `cover:`. The team page and home list these as its boards.
const boards = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/boards' }),
  schema: ({ image }) =>
    z.object({
      team: z.string(),
      name: z.string(),
      order: z.number(),
      summary: z.string(),
      domain: domain.optional(),
      specs,
      cover: image().optional(),
      coverAlt: z.string().optional(),
      repo: z.string().url().optional(),
      boards: z.array(z.string()).default([]),
      boardCaption: z.string().optional(),
      draft: z.boolean().default(false),
    }),
});

// Experience -------------------------------------------------------------------
// Jobs and internships: src/content/experience/<slug>.md (or a folder with photos).
const experience = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/experience' }),
  schema: ({ image }) =>
    z.object({
      company: z.string(),
      role: z.string(),
      team: z.string().optional(), // group inside the company
      location: z.string().optional(),
      start: z.coerce.date(),
      end: z.coerce.date().optional(), // leave out for a current role
      domain,
      summary: z.string(),
      highlights: z.array(z.string()).default([]),
      tools: z.array(z.string()).default([]),
      logo: image().optional(),
      // Fallback when the logo can't be stored in the repo yet.
      logoUrl: z.string().url().optional(),
      // The company's own colours, used for its spread and page instead of a look.
      brand: z.object({ bg: z.string(), ink: z.string(), accent: z.string(), logoBg: z.string().optional() }).optional(),
      // One line about the company itself, for readers who don't know it.
      about: z.string().optional(),
      links,
      draft: z.boolean().default(false),
    }),
});

// Journal ------------------------------------------------------------------------
// Casual hobby posts, laid out like a contact sheet: src/content/journal/<slug>/index.mdx
// Mostly photos with short captions; the body can be a few lines or empty.
const journal = defineCollection({
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/journal' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      date: z.coerce.date(),
      summary: z.string().optional(),
      tags: z.array(z.string()).default([]),
      photos: z
        .array(z.object({ src: image(), alt: z.string(), caption: z.string().optional() }))
        .default([]),
      videos,
      // Link a journal post to a project when it's a behind-the-scenes note.
      project: reference('projects').optional(),
      draft: z.boolean().default(false),
    }),
});

// Outside of work -------------------------------------------------------------
// Hobbies and the rest of life: src/content/outside/<slug>/index.mdx
// Each one gets its own themed background scene instead of the signal.
const outside = defineCollection({
  loader: glob({ pattern: '**/index.{md,mdx}', base: './src/content/outside' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // Short line under the title, e.g. "Skule Orchestra".
      where: z.string().optional(),
      // headline: true makes `where` the page's big magazine headline, with the
      // title as the small kicker above it (Dragon boat -> IRON DRAGONS).
      headline: z.boolean().default(false),
      summary: z.string(),
      // Background trace for this section of the Outside page.
      wave: z.enum(['analog', 'digital', 'mixed', 'swing', 'stroke']).default('analog'),
      // Little icons that ride along the signal: music notes, a dragon boat, weight plates...
      rider: z.enum(['note', 'boat', 'plate', 'camera', 'ball']).optional(),
      // Themed background for this hobby's spread (src/scripts/scenes.ts).
      scene: z.enum(['boats', 'staves', 'barbells', 'viewfinder', 'pitch']).optional(),
      look: z.enum(LOOK_NAMES).optional(),
      since: z.coerce.date().optional(),
      facts: specs,
      // Wide photo at the top of the hobby's own page (and in its slideshow).
      cover: image().optional(),
      coverAlt: z.string().optional(),
      // Upright photo for the After hours spread, if the cover is too wide to crop to 4:5.
      spread: image().optional(),
      spreadAlt: z.string().optional(),
      photos: z
        .array(z.object({ src: image(), alt: z.string(), caption: z.string().optional() }))
        .default([]),
      // Results worth naming, newest first. Shown beside the story, not as a stat wall.
      results: z.array(z.object({ year: z.string(), event: z.string(), result: z.string() })).default([]),
      // spiral: true hangs every photo on a turning helix above the slideshow
      // (Spiral.astro). Meant for photo-led hobbies like Photography.
      spiral: z.boolean().default(false),
      // Line above the video clips on the hobby's page.
      clipsLabel: z.string().optional(),
      videos,
      links,
      order: z.number().default(0),
      draft: z.boolean().default(false),
    }),
});

export const collections = { projects, teams, boards, experience, journal, outside };
