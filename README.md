# Portfolio

Justin Lo's engineering portfolio. Built with [Astro](https://astro.build) and
[GSAP](https://gsap.com), deployed on [Vercel](https://vercel.com). Every push to
`main` goes live automatically.

**How it works:** [docs/](docs/README.md) explains the whole site, biggest picture first.

## Edit the words on a page

Open the file on github.com, click the pencil icon, change the text, **Commit changes**.
The site updates in about two minutes. Each photo folder's README also links to its page's file.

| Page | Edit this file |
|---|---|
| A project | `src/content/projects/<project>/index.mdx` |
| HPVDT | `src/content/teams/hpvdt/index.mdx` |
| One HPVDT board | `src/content/boards/<board>.mdx` |
| Altera, EDL | `src/content/experience/altera.mdx`, `edl.mdx` |
| A hobby (After hours) | `src/content/outside/<hobby>/index.mdx` |
| About | `src/pages/about.astro` (the paragraphs), `assets/aboutme/content.md` (the photo's story) |
| Photo captions | `captions.txt` in that photo folder |

At the top of each `index.mdx`, between the `---` lines, are the title, the one-line
summary (also used on the home page) and the specs. Everything below is the article.
Lines with `REVIEW:` or `TODO(Justin)` are notes for you and never show.
Rough notes or asks for Claude go in a `CLAUDE.md` in the photo folder.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install      # once, after cloning
npm run dev      # opens a live-reloading preview at http://localhost:4321
npm run build    # makes the production site in dist/ (what Vercel runs)
```

## Add photos

Upload them on github.com into `assets/<section>/<slug>/` (Add file → Upload files →
Commit). The page updates on its own in about two minutes. Details: `assets/README.md`.

## Add a project

1. Copy `src/content/projects/example-project/` to a new folder, e.g.
   `src/content/projects/led-matrix-clock/`. The folder name becomes the URL:
   `/projects/led-matrix-clock/`.
2. Make `assets/projects/led-matrix-clock/` and drop photos in it. Astro resizes
   and compresses them automatically, so full-size camera photos are fine.
3. Edit `index.mdx`: fill in the fields at the top (title, summary, date, cover,
   gallery, videos, links) and write the build log below the `---` line.
4. Set `draft: false` when it's ready to go live. Drafts show in `npm run dev`
   but never on the live site.

If a field is wrong (missing cover, bad date, etc.) the build stops and tells you
which file and field to fix.

### Videos

Don't put video files in this repo. Upload to YouTube (unlisted is fine), Vimeo
or Cloudflare Stream and paste the share link under `videos:`. The page embeds
it automatically.

## Content types

| Folder | What | Key fields |
|---|---|---|
| `src/content/projects/<slug>/` | Projects (course, personal) | title, summary, date, status (complete / in-progress / placeholder), domain (hardware / software / both), context, specs, cover, gallery, videos |
| `src/content/teams/<slug>/` | Design teams (HPVDT) | name, role, start/end, contributions (one per board/system) |
| `src/content/experience/<slug>.md` | Jobs and internships | company, role, start/end, summary, highlights |
| `src/content/journal/<slug>/` | Casual hobby posts (contact-sheet layout) | title, date, photos, optional project link |

All fields are defined in `src/content.config.ts`. Lines marked `REVIEW:` are
notes for Justin to check; they never show on the site.

## Where things live

```
assets/                      photos, captions and notes, one folder per page
docs/                        how the site works, top-down (docs/phone-audit/: old phone screenshots)
src/
  content/projects/<slug>/   one folder per project: index.mdx
  content/teams/, boards/    the design team page and its circuit board pages
  content/experience/        jobs
  content/outside/           hobbies (After hours)
  content/journal/           casual posts
  content.config.ts          the list of fields each kind of page has
  pages/                     URLs: index.astro is "/", projects/[slug].astro is each project
  layouts/Base.astro         shared <head> and page shell
  components/                page pieces (figures, clips, galleries, circuit boards, ...)
  scripts/                   what runs in the browser; motion.ts has the scroll animations
  data/                      circuit board details and which page gets which background
  styles/global.css          colors, fonts, spacing
public/                      files served as-is (icon, board drawings, sounds)
scripts/                     helper programs run by hand (scripts/kicad/ for boards)
inbox/                       raw material for Claude to write up
```
