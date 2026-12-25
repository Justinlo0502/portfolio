# Design brief: Signal / Lookbook

The site is Justin Lo's engineering portfolio: PCBs, FPGAs, firmware and the
software on top. It should read like a fashion lookbook made by an engineer,
not like a developer template. Every Claude session working on this repo
follows this file. If a choice isn't covered here, pick the bolder option that
still fits, then add it here.

## The idea

- **Lookbook.** Each project is a "look": a full-height spread on its own
  saturated colour field, a big photo, a huge title, and credits where a
  lookbook would list garments, except they list parts and specs.
- **Signal.** Thin oscilloscope traces run behind colour fields. The cursor acts
  like a probe: traces near it ring and flatten. Since 2026-12-16 the signal is only
  the fallback and the home/section backdrop: every engineering page with an entry in
  `src/data/backgrounds.ts` wears its own scene instead (see Page backgrounds).
- **Page backgrounds (2026-12-16).** Justin: "an FPGA internship with analog
  signals in the background doesn't make sense", so each project, job and team
  page gets a scene of its own subject, at the dragon boat scene's level: an
  illustrated place or object with depth, flat printed linework in the field's
  ink, the accent spent on one detail, always moving on its own. HPVDT (team page and
  every board page): the real Waterford Hills layout, traced from the circuit's
  facility map, with top-down speedbikes lapping it clockwise (Justin rejected a
  Battle Mountain road scene and a side-on hill chase as "not the real thing").
  This Website (`site-press`): a small printing-press line on pad paper. Loose
  parts ride a belt, a press stamps them into a browser page, a gate checks it
  (a crooked build gets a red cross and drops through the floor) and good pages
  ride up a mast and fly to a few screens. A click hurries it to the next stamp.
  The machines are painted in the same palette, much
  fainter behind the words on Personal. On phones the belt sits low so the back link has clear air.
  Altera: an Agilex chiplet package with signals flying (general architecture,
  never the project). EDL: Wall-E with the VCU inside sending to a cell tower.
  Healfy: a runner, a dragon boat crew and a squatter over one heart-rate trace,
  redrawn 2026-12-23 (Justin: "way better" than the stick figures) as a two-colour
  sports-poster print: one athlete, one body (`body.ts`), solid muscle-shaped
  figures in the crew's dark singlet, and real technique (planted foot matches the
  road, blade matches the water, bar over midfoot, hips below parallel). No capsule
  limbs, no made-up stats. Behind words (`s.quiet`) it prints dark on the field so the copy stays readable. One each for the other projects (MESI caches, the mecanum
  rover, a VGA squat judge with three lights, the SSB phasing trick, hanging PCB
  ornaments in snow under a garland of red and gold lights on a pine-green
  field (look `evergreen`, so it no longer clashes with Healfy's orange), the synth keys). Scenes live in
  `src/scripts/backgrounds/<name>.ts` and load only on their page; the HPVDT
  speedbike is one shared side-profile drawing (`streamliner` in `h.ts`) taken from
  the team's photos: tall rounded tail where the rider's head is, long taper to a
  low nose, wheels barely showing. Pointer effects are optional and small; drop any
  that fight the animation. On a page header the scene plays on a stage at the top
  of the field with the title at its foot, and the deck and credits sit below it on
  the plain field, so the scene never runs under body text. On section pages a
  spread plays its page's scene behind the words (the copy
  column), never behind the photo, and the spread stays one screen tall (Justin,
  2026-12-17: a separate scene band made each project take three scrolls). Page
  scenes draw on a fixed artboard (1440x600, or 390x470 for upright boxes) scaled
  to fit their box, so they look the same on every screen size. Previews of every option:
  https://claude.ai/artifact/Sn98yTJLo8B5hvow394vAL. Never reference "Go Deeper
  Please" for the squat analyzer (Justin, 2026-12-16).
- **After hours is a bookcase (2026-12-16, redrawn flat 2026-12-17).** The page
  is one shelf and nothing else: a book per hobby on an oak plank with iron
  brackets, a trailing plant, a brass bookend and two books lying flat under a
  ticking metronome. All HTML, CSS and SVG (cloth and grain are SVG noise), so it
  is there with the page; the three.js shelf was dropped (it took about 2s to
  appear and popped in). Stylized, not realistic. Pointing slides a book up out
  of the row; clicking takes it off the shelf, turns it to its cover and opens it
  (no page flipping): the inside cover holds the hobby's photo, whole, and the
  first page is the hobby page itself in miniature (fetched, laid out at full
  width, scaled down). The whole opening is one unbroken motion
  (Justin, 2026-12-18: no stops, no scrolling, no hiccups): every stage starts
  before the last ends, and the page then grows by itself until it fills the screen,
  where it looks exactly like the hobby page, and the swap is a straight cut. On
  wide screens the miniature spans both pages (the opener's photo page sits inside
  the cover) and the opener reflows from the book's proportions to the screen's
  as it grows. Opening and closing play real book recordings (Kenney RPG Audio, CC0,
  public/sounds; sound.ts)
  (`html.bk-cut`, no fade): the morph is the transition (`src/scripts/book.ts`).
  (The old scroll-to-read stage, with Escape and "Put it back", was dropped.) To keep it
  smooth: each book's miniature is built while the shelf is idle, the timeline is
  stepped with a capped time step (a busy frame slows it, never skips it), and the
  room's veil has no backdrop blur. On a
  hobby page, scrolling up past the top (or the "After hours" link) shrinks the
  page back into the book and shelves it. `html` keeps a stable scrollbar gutter
  so the miniature and the real page are the same width. Warm paper (#f3efe6).
  Covers follow modern literary fiction (Fitzcarraldo Editions' flat typographic
  fields, Penguin-style spine marks): one flat field in the club's colour, the
  title in Instrument Serif, "JUSTIN LO" in small spaced capitals in the accent,
  a hairline with a "JL" monogram as the imprint. Spines: title in the serif
  reading down, author in spaced caps, "JL" at the foot. No photos on covers.
  The CSS shelf in the page is the fallback (no WebGL; reduced motion just
  navigates) and keeps the keyboard and screen-reader links.
  Each hobby page keeps its own scene (`scene:` in frontmatter,
  `src/scripts/scenes.ts`, canvas 2D). Each is printed linework in the field's ink with the accent spent
  on one detail: dragon boat crews pulling across engraved water under a low
  Toronto skyline (accent: dragon heads; pointer drops ripples), music staves
  drifting with a swing-time tune that lights up at a playhead (pointer bends
  the staves), gym barbells doing reps as a Muybridge-style chronophotograph
  with a depth line that flashes, a camera viewfinder with AF points locking
  on, a light meter and a breathing aperture, and a soccer tactics board with
  dashed pass arrows. Flat, editorial, never cartoonish. One scene per hobby;
  new hobbies get a new scene in the same spirit, not the signal.
- **Block diagrams** (This Website and `docs/`, `<Diagram>`). Real engineering
  block diagrams, like the functional diagram on page one of a datasheet, not
  infographics. One data file per diagram (`src/data/diagrams/<name>.mjs`) draws
  both the page and the docs copy (`npm run diagrams`), with a wide and a tall
  layout so phones get real text sizes, never a shrunken drawing. Drawing
  language: a pale pad sheet with dark ink in light and dark mode; orthogonal
  wires (solid signal, thick slashed bus, dashed control); plain blocks, a double
  left edge for stores, dashed boundaries for zones, a diamond for a decision. Blocks are flat printed
  colour (Justin, 2026-12-22: more colour): ochre people, navy files, pale blue
  machines, red decisions, rose side helpers, moss screens; `tone:` overrides it
  where a diagram groups by something else. A
  red-pencil pulse walks the wires in order. Point at, focus or tap a block for
  its note; its neighbours stay lit and the pulse steps aside. With reduced
  motion nothing travels.
- **Contact sheet.** The Journal is a roll of film: frames on a black strip with
  orange edge markings. Casual posts, photo first.

## Type

| Role | Face | Notes |
|---|---|---|
| Display | **Panchang** 700/800 (Fontshare) | Extended geometric. Always uppercase. Titles, big statements. Never for body text. |
| Text | **Switzer** 400/500/600 (Fontshare) | Body, decks, nav. 17–18px body, 1.6 line height, 60–70ch measure. |
| Book covers | **Instrument Serif** 400 + italic (Google Fonts) | The After hours books and the hobby pages' magazine openers (titles, decks, captions). |
| Data | **Martian Mono** (Fontsource) | Only for specs, dates, readouts, counters, captions with measurements. Never as decoration. |

Display titles never break inside a word. When a long word (ENGINEERING,
DEMODULATOR) is wider than its column, `src/scripts/fit.ts` shrinks that
title until the word fits; don't use `overflow-wrap: anywhere` or hyphens on
display type.

Fonts are fetched by Astro's Fonts API at build time (`astro.config.mjs`) and
self-hosted. Don't add Google Fonts links. Don't use Inter, Bodoni, Playfair,
Space Grotesk, Satoshi or system fonts as a display voice.

## Colour

Muted, printed colour, not screen neon. References: two-colour jazz record
sleeves (Blue Note, Impulse), Braun and Dieter Rams product colours, Teenage
Engineering, Aesop and Kinfolk. Paper `#ebe6dc` and ink `#1d1b18` are the
neutral base. Colour comes in large flat fields that run to the screen edges,
one per look (`src/looks.ts`):

| Look | Ground | Ink | Accent |
|---|---|---|---|
| indigo | `#2c3a63` | `#f1ece2` | `#e0b25a` |
| clay | `#b4573a` | `#f7f0e6` | `#1f1a16` |
| moss | `#4f5f47` | `#eeede2` | `#e0b25a` |
| ochre | `#d9a948` | `#1e1a13` | `#2c3a63` |
| rose | `#d9b9a6` | `#221a17` | `#b4573a` |
| graphite | `#26262a` | `#ece7dd` | `#e0b25a` |

Clubs wear their own colours, muted (`CLUB_LOOKS` in `src/looks.ts`, pinned
with `look:`, never handed out in rotation; `accent2` is a second colour):

| Look | Ground | Ink | Accent | Accent 2 |
|---|---|---|---|---|
| iron (Iron Dragons) | `#262a58` | `#f2ebd7` | `#e6c13f` | `#cf4b33` |
| orchestra (Skule Orchestra) | `#2c5240` | `#efe9da` | `#e0b25a` | `#1d1b18` |
| evergreen (PCB ornaments) | `#1d3a2c` | `#f3ecdc` | `#d2453a` | `#e6bf5a` |
| engpad (This Website) | `#cdd6bb` | `#22301f` | `#a8442c` | `#2c3a63` |

The site has one icon: a browser window with an ochre title bar and a red-pencil
trace on dark green. The browser tab (`public/favicon.svg`, `.ico`, and
`apple-touch-icon.png` for phones) and the This Website cover are the same drawing
(`assets/projects/this-website/source/this-website-icon.svg`); change them together.

`engpad` is engineering-pad green with pencil ink, red pencil and blue. Its
ground is too pale to colour a drop cap or figure number on paper, so a look like
that sets `mark` (here the red pencil), which the article uses instead.

Sections own a look: Design teams moss, Academic clay, Personal ochre, After
hours graphite. Companies wear their own brand colours (`brand:` in experience
frontmatter), e.g. EDL maroon `#6e1e2c`. The footer is film
black `#1a1917` with ochre type. A project keeps the same colour everywhere.
Secondary text on a colour field is the field's ink at reduced opacity, never
grey. No fully saturated or fluorescent colours.

## Sections

Tabs: Experience, Design teams (HPVDT only), Academic, Personal, After hours
(the Journal hangs off After hours), About. About is one spread: a
headshot on a rose field (crop marks and a trace until the photo lands in
`src/assets/about/`), a short first-person background and a credits list. The home page is short (2026-12-16): a big name and the section titles, then a film reel. Never quantify (no counts of internships or projects). No slogans about
"hardware and software".

**Home (2026-12-16, simplified).** An audit found the old home too busy (about
11 things moving above the fold, five shuffling-deck chapters repeating the nav,
about 8 screens long), so it is now two pieces and about two screens:

- The cover (Justin, 2026-12-16: bigger name, titles only): the name stacked
  in Panchang as large as its column allows, "ECE @ UofT" under it in spaced
  Martian Mono capitals and nothing else (no issue line, no Altera line), and
  the section titles in small Panchang beside it with no teasers, each opening
  its section. On phones the titles move below the reel so the photos show on
  the first screen.
- The film reel (`src/components/FilmReel.astro`, `src/scripts/film.ts`),
  Justin's pick over a viewfinder and slide-mount take: one row of photos on a
  strip of 35mm film (`--film` base, sprocket holes, orange `#e0b25a` edge print
  with frame numbers and the year), rolling slowly left and looping. Fixed
  height, each frame as wide as its photo: never cropped. Photos are slightly
  faded and warm, like old prints, and come to full colour on hover with a
  caption. Hover, focus, off screen or the Pause button stop it; with reduced
  motion it is a still strip you scroll sideways.
- A light film grain over the home page (the only page with it).

One moving thing per screen on the home page: don't add decks, floating photos
or parallax back. Earlier rejected: a pinned scroll slideshow (2026-12-08) and
floating photos (2026-12-16). Reel photos and cover lines are set at the top of
`src/pages/index.astro`.

## Layout

- Full-bleed colour bands, content max 1320px, gutter `max(5vw, 16px)`.
- Looks alternate photo left / photo right on desktop, stack on phones
  (title, photo, credits).
- Project pages open on the look's colour field with the title, then the cover
  photo overlaps the field's bottom edge, then the article with a sticky side
  column of role, tools and links.
- Photos are the content. Big, never in small card grids.
- **Never crop a photo (Justin's rule, 2026-12-07).** Every photo, everywhere
  (covers, spreads, galleries, prints, cards, inline figures), shows at its own
  aspect ratio. No `object-fit: cover`, no forced `aspect-ratio` on images, no
  zoom-on-hover inside a clipping box. Cap height instead (upright covers stop
  at ~86svh); where a fixed frame is unavoidable (the deck cards, the slideshow
  stage, contact-sheet frames) the photo is letterboxed with `object-fit: contain`.

## Phones (760px and under)

Phones get the simplest version of each page, not the desktop squeezed
(phone audit, 2026-12-16). The rules:

- The masthead is one line: the name and a **Menu** button. The tabs (plus the
  Journal) open as a full-screen sheet in the page's colours, in big Panchang, the
  current tab marked with an arrow. A native `popover`, no script; it drops in on
  the drawer curve and closes when a link is followed. No tab is ever hidden off
  the edge of a scrolling strip.
- Section pages (`Spread.astro`): photo, title, meta, the one-line deck and the
  button. The longer summary and the specs stay on the project's own page.
  Logo cards go wide (16:10) instead of a 4:5 square that fills the screen.
- Feature headers drop the summary when there is a deck (the article opens with
  the same story). The specs stay; they are the lookbook credits.
- Side columns (role, tools, links) become label | value rows between two rules,
  above the article. On jobs, the note about the company moves under the article.
- HPVDT's board grid becomes a list: a small uncropped print of the board beside
  its number, name, line and links. Specs live on each board page.
- Touch targets are at least 44px tall (Menu, back links) and link rows get
  vertical padding. The footer is shorter and its links sit on one line.

## Motion

- **Lenis** smooth scroll, synced to GSAP ScrollTrigger.
- **SplitText** line reveals on display titles only (lines slide up out of a mask).
- **View transitions** between pages (Astro `ClientRouter`); a project's title
  morphs from the home page into its page header.
- **Page background scenes** in `src/scripts/backgrounds/` (canvas 2D, run by `src/scripts/scenes.ts`, paused off screen).
- **Shader traces** in `src/scripts/signal.ts` (plain WebGL, no library), with a
  canvas 2D fallback.
- Photos drift slightly against the scroll inside a look.
- After hours bookcase: see "After hours is a bookcase" above. Hobby scenes pause off
  screen; with reduced motion they draw one still frame and redraw only on
  pointer move.
- Team and club marks: any `logo*.png`/`.svg` in a hobby's photo folder
  (several are fine, e.g. `logo-skule-nite.png`). Logos
  are treated as real objects, never pasted flat. A round crest (Iron Dragons)
  is struck as a 3D coin (`Coin.astro`, `src/scripts/objects.ts`): enamel
  front in a brass bezel, brass back with the name in relief, reeded edge. It
  sways, leans toward the pointer and is tossed over on tap. It fills the
  photo slot until photos arrive, then shrinks to a brass-ringed badge by the
  title. On Music, a round crest (Skule Nite) is the record's centre label,
  turning with it, and a wide wordmark (Skule Orchestra) is printed on the sleeve,
  which is built as three planes (sleeve back, disc, grained front) that lean
  toward the pointer, the disc sliding out on hover; with photos it becomes a
  badge on a paper chip. The section takes the club's colours so the logo is
  at home.
- Gallery photos and board cards (`data-reveal`) are uncovered by an upward wipe.
- Project, team and experience write-ups are informal technical articles: text at
  reading measure, photos placed inline with `<Figure>` / `<Figures>` / `<Clip>`
  (`src/components/`), breaking out to the full article column. Captions in
  Switzer with a mono "FIG. 01" counter in the look's colour. Upright photos never
  run full width; rows share one height (each item's width follows its aspect
  ratio). Side notes fold into `<details>`. Inline photos are dropped from the
  gallery below.
- Galleries (`src/components/Gallery.astro`): two columns with every third photo
  full width on project and team pages. Photos come from `assets/<section>/<slug>/`.
- Hobby pages (`/outside/<slug>/`, one per book on the shelf) open like a
  magazine feature (2026-12-17): a two-page spread filling the first screen. Left,
  the photo page on paper (#f2ebdc): the upright photo whole as a plate, an italic
  serif caption, a folio. Right, the title page in the club's colour with its scene
  dimmed: back link, spaced-caps kicker over a rule, the title huge in Instrument
  Serif, the summary as an italic deck, "By Justin Lo", the crest as a small
  medallion and an "After hours · 0N" folio. Phones stack it: title page, then the
  photo. This is the spread the open book shows, so the book grows into it. Then
  the wide cover (when there's a separate spread photo), the story with a sticky
  side column (results as a small card in the club's colours: year, event, what
  we won; never a stat wall), muted looping clips, then **The roll**.
- `headline: true` on a hobby turns its `where` into the page's magazine
  headline: the club name huge in Panchang in the accent colour (IRON DRAGONS
  in yellow), the hobby as a small letterspaced kicker over a rule above it.
- The roll (`src/components/Reel.astro`, `src/scripts/reel.ts`) is the
  slideshow: one photo at a time on a lightbox stage a shade darker than the
  field, never cropped (Frosh photos are collages). Frames wipe in from the side
  they came from; a hairline timer sweeps while a frame holds (4 s). It keeps
  rolling the whole time it's on screen, even on hover (Justin wants it always
  moving); only the pause button stops it. Reduced motion swaps frames without
  the wipe. Big
  frame counter in the accent, the caption beside it, the whole roll as a
  numbered contact strip underneath. Arrows, swipe, ← → and full screen.
  `#frame-3` opens it on that frame.
- A hobby's book uses its upright `spread:` photo, else its cover, else its
  first photo, set whole inside the cover. (The old After hours spreads, with
  their prints, coin and record sleeve, were retired for the bookcase.)
- Videos (`VideoEmbed.astro`): YouTube Shorts embed 9:16. `quiet: true` clips
  autoplay muted on a loop with no controls, like moving photos. Clips of mixed
  shapes share one row at equal height (flex-grow = aspect ratio), wrapping to a
  second row when there are many. Justin's clips live on his YouTube channel
  (unlisted, "Portfolio clips" playlist) and embed with `quiet: true`.
- **Effects** (chosen from the effects exploration, 2026-12-07; liquid
  distortion and goo buttons were ruled out as off-brand):
  - Exploded view (`Board.astro`, hook `[data-board]`): a real circuit board
    traced from its KiCad file by `scripts/kicad/extract.py` (one SVG per layer
    in `public/boards/<slug>/`, metadata in `src/data/boards/<slug>.json`,
    legend wording in `src/data/boards/legends.json`). Layers stack in CSS 3D in
    their real positions and open as the figure scrolls up the screen; pointing
    at a legend line lifts that layer. Several slugs give revision tabs. Flat
    printed colours, never glossy renders. Used on every HPVDT board and the
    Christmas ornament. Re-run the extractor when a board changes.
    Layers sit 50px apart (30px on phones). A client board can be locked:
    `<Board locked="<slug>">` shows a passcode form and decrypts
    `public/locked/<slug>.bin` (made by `scripts/kicad/lock.mjs` from files kept
    out of the repo) in the browser. Used for the EDL cellular module.
  - 3D model (2026-12-08): where `src/data/boards/models.json` has the slug,
    the board's panel gets a "3D model | Layers" switch. The 3D view is a
    three.js canvas (`src/scripts/board3d.ts`), imported when the figure comes
    near the screen (3D is the default view), of a GLB
    exported from the KiCad file with every part's model (`scripts/kicad/model.sh`).
    Drag turns it (slow auto-spin until touched, none with reduced motion), pinch
    or Ctrl/Cmd + scroll zooms (plain scroll keeps scrolling the page), "Pull
    apart" lifts parts off and spreads the copper/mask/silk layers, "Flip over"
    shows the back, pointing names the part. The board's real KiCad colours are
    kept (it's a model of the object, not a printed drawing), but lit for contrast: dim environment, warm low key light casting soft shadows, cool rim light, whites held to ivory. Parts with no
    public model are listed under the controls, never faked; generic same-package
    bodies are named as such. Latest revision only. The locked EDL board's model is encrypted too (`public/locked/edl-ccm-model.bin`, `scripts/kicad/lock_model.mjs`) and opens with the same passcode, 3D first. Phones: 78vw tall, max 420px.
  - Board pages (`src/content/boards/<slug>.mdx` -> `/teams/<team>/<slug>/`):
    one per HPVDT board. The cover is always a photo of the real board
    (`assets/teams/hpvdt/nexus/<slug>/cover.jpg`); until there is one, the card
    shows a "Photo to come" stand-in, never a KiCad render. The exploded view
    opens the page, then the write-up. Home and the HPVDT page link straight here.
  - Before and after (`Compare.astro`): two photos in one frame with a drag
    handle (a real range input). The frame takes the first photo's ratio; both
    are `contain`ed, so a mismatched pair is letterboxed. Used for the HPVDT
    telemetry board, KiCad layout to assembled board.
  - Bookcase on After hours (`src/scripts/book.ts`): replaced the record
    shelf (`shelf.ts`, retired 2026-12-16). Five spines fit one row on a
    390px phone, so phones get the same shelf. Under 861px the book opens on one big page
    (nearly the screen's width) instead of a two-page spread at half width each:
    the cover swings toward you and is gone by the time it's edge-on, then the
    page grows into the hobby page by itself. On touch
    screens the "pull down to put the book back" note only shows while pulling
    (it used to sit on the opener's photo); the back link still plays the close.
  - Leaning prints (`[data-lean]`, `objects.ts`): photos tilt a few degrees toward a mouse pointer. The frame moves, the
    photo inside is never shifted or trimmed. Nothing on touch.
  - Spiral (`Spiral.astro`, `spiral: true` on a hobby): every photo hung on a
    slowly turning helix above the roll, all at one height with their own
    widths. Drag to spin, tap to open that frame in the roll. Never hijacks
    scroll. On Photography only.
  - 404 (`src/pages/404.astro`, `src/scripts/ascii.ts`): "no signal" scope
    drawn in Martian Mono characters; the pointer is a probe that pulls the
    waveform back out of the noise. ASCII stays on this page only.
- Buttons press to `scale(0.97)` on `:active`; no bounce.
- All scroll motion is built in `src/scripts/motion.ts` from `data-*` hooks inside
  one `gsap.matchMedia()`, in document order. Check it with
  `node scripts/check-motion.cjs` against `astro preview`.
- Everything respects `prefers-reduced-motion`: no smooth scroll, no reveals,
  traces drawn once and redrawn only on pointer move.

## Sound

- Quiet UI sound, synthesised in `src/scripts/sound.ts` (Web Audio, no files).
  Every cue is a small mechanical click, like a good keyboard switch: one click
  for buttons, a paper flick plus a soft click for the Shuffle button, a
  press-and-release pair when changing page, and a switch flicked up or down
  for the sound toggle. Justin asked for button clicks, not chimes.
- Nothing plays before the visitor's first click, tap or key press. Automatic
  deck shuffles, hovers and scrolling stay silent. Only deliberate actions make
  sound.
- Corner control (`SoundToggle.astro`), bottom left, film black with ochre type
  (on phones, 640px and under: bottom right, meter only, so it never covers
  left-aligned page buttons),
  persisted across view transitions. The choice is saved in `localStorage`.
  With no saved choice sound starts on, or off under `prefers-reduced-motion`.
- The control is shaped as a small player: its empty `.now` slot is where the
  planned Spotify "Playing …" line goes. Grow it sideways; don't add a second
  corner widget.
- Keep new cues in the same family (short mechanical clicks, low level). No
  chimes, musical notes, whooshes, game blips or sounds on hover.

## Banned

- Fade-up on every section; identical entrances everywhere.
- Kicker or eyebrow labels above headings; numbered section labels as decoration.
- Card grids of icon + heading + text; rounded soft-shadow boxes.
- Gradient text, glassmorphism, neon-on-black, purple gradients.
- React component kits (React Bits, Aceternity, Magic UI) used as-is.
- Monospace used as a "techy" costume outside data.
- Placeholder copy like "Lorem" or "Your text here" on the live site.

## Checking work

Build and look at it before calling it done: home, one project page, a team
page and the Journal, at 390px and 1440px wide. Use the skills in
`.claude/skills/` (`frontend-design`, `impeccable`, `gsap-*`) and run an
Impeccable critique on big changes.
