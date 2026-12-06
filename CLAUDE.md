# Notes for Claude

- Read `DESIGN.md` before any visual change. It is the design brief and wins over
  your defaults. Update it when a design decision changes.
- Photos Justin uploads go in `photos/<projects|teams|outside>/<slug>/` and render
  automatically (`src/photos.ts`, merged in the `get*` helpers in `src/lib.ts`).
  Don't move them into `src/content/`; add captions via the folder's `captions.txt`.
- Videos go in the same folders. `.github/workflows/process-videos.yml` runs
  `scripts/videos/process.mjs` (ffmpeg + a Claude title) and writes `clips.json`;
  only clips listed there render (`folderClips` in `src/photos.ts`). If Justin sends
  a video in chat, put it in the folder and run the script locally (needs ffmpeg).
- Content lives in `src/content/` (schema in `src/content.config.ts`); lines
  marked `REVIEW:` are questions for Justin and never render.
- Design skills are committed in `.claude/skills/`: `frontend-design`,
  `impeccable`, and the official `gsap-*` skills. Use them.
- Stack: Astro 7 + MDX, GSAP 3.15 (ScrollTrigger, SplitText), Lenis, Astro view
  transitions, a hand-written WebGL shader for the background traces. No React.
- Fonts download from Fontshare at build time. Without network access, build with
  `OFFLINE_FONTS=1 npm run build` (system fallbacks, layout only).
- Verify visually at 390px and 1440px before shipping. Vercel builds a preview
  for every branch.
