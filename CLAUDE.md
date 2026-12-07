# Notes for Claude

- Read `DESIGN.md` before any visual change. It is the design brief and wins over
  your defaults. Update it when a design decision changes.
- Photos Justin uploads go in `photos/<projects|teams|outside>/<slug>/` and render
  automatically (`src/photos.ts`, merged in the `get*` helpers in `src/lib.ts`).
  Don't move them into `src/content/`; add captions via the folder's `captions.txt`.
- Videos: Justin drops them in the same photo folders (or sends them in chat) and
  asks Claude to upload them. Claude uses the desktop app's built-in browser, where
  he is signed in to YouTube Studio: fetch the file from raw.githubusercontent.com
  (the repo is public) inside the Studio page and hand it to the upload dialog's
  `input[name=Filedata]`; title it from the frames; "not made for kids";
  visibility **Unlisted**; add to the unlisted "Portfolio clips" playlist. Then add
  the link under `videos:` with `quiet: true` in that entry's write-up (use
  `youtube.com/shorts/<id>` for upright clips so they lay out 9:16) and delete
  the raw file. Never publish a video as Public. No API keys.
- **Never crop photos** anywhere on the site (Justin's rule): every photo keeps its
  own aspect ratio. No `object-fit: cover` or forced aspect ratios on images; cap
  height or letterbox (`contain`) instead. Don't pre-crop files either.
- Write-ups are articles with photos placed inline: `<Figure src="<file in the photo folder>">`,
  `<Figures>`, `<Clip file=... url=...>` (no imports needed; see photos/README.md).
  Personal-story gaps are `{/* TODO(Justin): ... */}` comments, never invented.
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
