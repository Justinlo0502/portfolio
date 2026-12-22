# Notes for Claude

The single agent-facing doc for this repo (it absorbed the old `CONTENT.md`).
Justin is an engineer, not a web dev: keep his steps to "edit this file on GitHub".

## Rules

- Read `DESIGN.md` before any visual change. It is the design brief and wins over
  your defaults. Update it when a design decision changes.
- **Never crop photos** anywhere on the site (Justin's rule): every photo keeps its
  own aspect ratio. No `object-fit: cover` or forced aspect ratios on images; cap
  height or letterbox (`contain`) instead. Don't pre-crop files either.
- Personal-story gaps are `{/* TODO(Justin): ... */}` comments, never invented.
  Lines marked `REVIEW:` (`# REVIEW:` in frontmatter, `{/* REVIEW: */}` in a body)
  are questions for Justin and never render.
- No long generic intros and no quantified stats for internships.
- Bundle a batch of site changes into one PR and explain merging in plain words.
- Before touching HPVDT board content, pull the latest from the hpvdt repos
  (teammates keep committing).
- `docs/` explains the site top-down. When the pipeline, stack or skills change,
  update `docs/` and the matching diagram in `src/data/diagrams/`, then run
  `npm run diagrams`.

## Where the words live (tell Justin these when he asks)

Everything Justin touches lives in `assets/<section>/<slug>/` (a "block"): the
photos, `captions.txt`, his `content.md` (the page's words in plain Markdown) and
`CLAUDE.md` (his notes and standing instructions). The old `photos/` folder is
retired. The site builds from the files in the "Words" column below; `content.md`
mirrors them (format: `.claude/block-sync/content-format.md`).

| Page | Words | Photos, captions, notes |
|---|---|---|
| A project | `src/content/projects/<slug>/index.mdx` | `assets/projects/<slug>/` |
| HPVDT team page | `src/content/teams/hpvdt/index.mdx` | `assets/teams/hpvdt/` |
| One HPVDT board | `src/content/boards/<board>.mdx` | `assets/teams/hpvdt/nexus/<board>/` |
| A job | `src/content/experience/<slug>.mdx` (logo beside it) | `assets/work/<slug>/` |
| A hobby (After hours) | `src/content/outside/<slug>/index.mdx` | `assets/outside/<slug>/` |
| About | paragraphs and credits in `src/pages/about.astro`; the photo's story in `assets/aboutme/content.md` | `assets/aboutme/` |
| Home | the film reel's photos (`REEL`) and the cover lines (`COVER_LINES`) at the top of `src/pages/index.astro` | |

In an `index.mdx`, the block between the `---` lines holds the title, the one-line
`summary`, the italic `deck` and the specs; everything below it is the article.

## Files Justin drops in photo folders

- `captions.txt`: `file.jpg: caption`, one per line; the line order is the
  slideshow order; `#` lines are notes. The first photo (or `cover.jpg`) is the cover.
- `content.md`: the page's words as he wants them shown; he edits it in place.
  `/update-asset-content-all` puts edited ones on the site and rewrites each as a
  mirror of the live page. `assets/aboutme/content.md` is the exception: the About
  photo's caption, read directly by `about.astro`, never rewritten.
- `CLAUDE.md`: his rough notes, drafts and standing instructions (sources, cover,
  voice). `/update-claude-content <slug>` turns them into `content.md`, syncs the
  page, and trims `CLAUDE.md` to the standing instructions
  (`.claude/block-sync/block-CLAUDE.template.md`).
- Other `.md` drafts in a block (`leadership.md`, `homepage_summary.md`): treat
  like `CLAUDE.md` drafts.
- Slide decks, PDFs and other sources: mine them for technical content (use
  Sonnet/Haiku subagents for audits). Anything only on his computer, ask him to
  commit it.
- `README.md`: written by Claude, the "upload here / edit words here" pointer.
- The skills and their Sonnet subagents are committed: `.claude/skills/update-*`,
  `.claude/agents/`, `.claude/block-sync/`.

## Photos, figures and videos

- Uploads in `assets/<projects|teams|work|outside>/<slug>/` render automatically
  (`src/photos.ts`, merged in the `get*` helpers in `src/lib.ts`). Don't move them
  into `src/content/`. HEIC converts to JPG via `.github/workflows/convert-heic.yml`.
- Write-ups are articles with photos placed inline (no imports needed; see
  `assets/README.md`): `<Figure src="<file in the photo folder>" caption="...">`
  (`size="inset"` or `"tall"`), `<Figures>` for a row, `<Clip file=... url=...>`,
  `<Board slugs={[...]}>` for exploded PCB views. A photo used inline is left out
  of the gallery at the bottom.
- Videos: Justin drops them in the same photo folders (or sends them in chat) and
  asks Claude to upload them. Claude uses the desktop app's built-in browser, where
  he is signed in to YouTube Studio: fetch the file from raw.githubusercontent.com
  (the repo is public) inside the Studio page and hand it to the upload dialog's
  `input[name=Filedata]`; title it from the frames; "not made for kids";
  visibility **Unlisted**; add to the unlisted "Portfolio clips" playlist. Then add
  the link under `videos:` with `quiet: true` in that entry's write-up (use
  `youtube.com/shorts/<id>` for upright clips so they lay out 9:16) and delete
  the raw file. Never publish a video as Public. No API keys. Frames grabbed for
  titling go in `.claude-frames/` (git-ignored).
- Build logs: a Journal post `src/content/journal/<yyyy-mm-dd-slug>/index.mdx`
  with `project: <slug>` shows as a dated Build log on that project page.
- Raw material for a new story can also arrive in `inbox/<slug>/` (see its README):
  write it up, move photos to `assets/`, empty the inbox folder.

## Stack and checks

- Content schema: `src/content.config.ts`.
- Design skills are committed in `.claude/skills/` (sources in its `SOURCES.md`):
  `frontend-design`, `impeccable`, the official `gsap-*` skills, `emil-design-eng`
  (motion and interaction taste), `ui-ux-pro-max` (searchable styles, palettes, font
  pairings, UX rules), `web-design-guidelines` (Vercel's UI review checklist) and
  `extract-design` (pull an inspiration site's tokens with `npx designlang`). Use them.
  DESIGN.md still wins over any skill's defaults.
- Stack: Astro 7 + MDX, GSAP 3.15 (ScrollTrigger, SplitText), Lenis, Astro view
  transitions, a hand-written WebGL shader for the background traces. No React.
- Fonts download from Fontshare at build time. Without network access, build with
  `OFFLINE_FONTS=1 npm run build` (system fallbacks, layout only).
- Verify visually at 390px and 1440px before shipping. Vercel builds a preview
  for every branch.
