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
  like a probe: traces near it ring and flatten. The trace shape tells you the
  kind of work: smooth sine for hardware, square for software, in between for
  both. This is the signature motion on the engineering pages. Don't add
  competing background effects there.
- **After hours is a bookcase (2026-12-16).** The page is one shelf and nothing
  else: a hardcover per hobby, drawn in three.js (`src/scripts/book3d.ts`), on a
  wooden ledge. Pointing slides a book a little out of the row; clicking takes it
  off the shelf, turns it to its cover and opens it (no page flipping): a
  frontispiece on the left (the hobby's photo, whole) and the title page on the
  right in the club's colour. Then the page holds still and scrolling (wheel,
  swipe, arrow keys; a tap reads all the way) grows the title page until it
  fills the screen and becomes the hobby page (`src/scripts/book.ts`). Scrolling
  back past the start, Escape or "Put it back" returns the book. On a hobby
  page, scrolling up past the top puts the book back the same way (scroll down
  to read, up to put it back). Every hobby has a page. The page is light: warm
  paper (#f3efe6) with ink type and a pale oak ledge, the books lit brightly
  with a soft shadow on the wall (Justin found the dark version cluttered).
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
- **Contact sheet.** The Journal is a roll of film: frames on a black strip with
  orange edge markings. Casual posts, photo first.

## Type

| Role | Face | Notes |
|---|---|---|
| Display | **Panchang** 700/800 (Fontshare) | Extended geometric. Always uppercase. Titles, big statements. Never for body text. |
| Text | **Switzer** 400/500/600 (Fontshare) | Body, decks, nav. 17–18px body, 1.6 line height, 60–70ch measure. |
| Book covers | **Instrument Serif** 400 + italic (Google Fonts) | Only on the After hours books (titles, spines, frontispiece captions). |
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

Sections own a look on the home page: Design teams moss, Academic clay,
Personal ochre, After hours graphite. Companies wear their own brand colours
(`brand:` in experience frontmatter), e.g. EDL maroon `#6e1e2c`. The home
page's experience chapter is titled "Internships." and has no fixed look: it
takes on the colourway of whichever company card is on top of its deck,
cross-fading as the deck shuffles, with the caption naming that role. The footer is film
black `#1a1917` with ochre type. A project keeps the same colour everywhere.
Secondary text on a colour field is the field's ink at reduced opacity, never
grey. No fully saturated or fluorescent colours.

## Sections

Tabs: Experience, Design teams (HPVDT only), Academic, Personal, After hours
(the Journal hangs off After hours), About. About is one spread: a
headshot on a rose field (crop marks and a trace until the photo lands in
`src/assets/about/`), a short first-person background and a credits list. The home page is a Wrapped-style scroll:
a magazine-cover intro, then one full-height
chapter per section with a line of story, a shuffling deck of that section's
cards (projects, roles, boards, hobbies) and a link to the tab, then a list of
tabs. Never quantify (no counts of internships or projects). No slogans about
"hardware and software".

**Home cover (2026-12-08, Justin picked it over a scope-screen and a film-strip
hero).** The intro reads like a magazine cover on paper with the signal behind:
a mono issue line ("Portfolio · Toronto · <season> <year>"), the name stacked
on two lines in Panchang, the one line "ECE @ UofT | Systems RTL @ Altera",
then cover lines: one per home chapter, a mono number, the section in small
Panchang and a short teaser (no stats), each jumping to its chapter. Behind the words and in
front of the signal, photos from across the site float like loose prints
(`src/scripts/float.ts`): each keeps its own shape (never cropped), tilted a
little, at a depth (near ones bigger, brighter, with deeper shadows). They are
always gently drifting on their own slow loops, lean away from the pointer by
depth, rise at different speeds as you scroll off the cover, and straighten and
come forward on hover with a mono tag; a click opens the page. Phones show six,
above the name. Justin rejected a pinned scroll slideshow (2026-12-08: having to
scroll through it felt weird). With reduced motion they rest in place. Photos,
their spots and the cover lines are set at the top of `src/pages/index.astro`.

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

## Motion

- **Lenis** smooth scroll, synced to GSAP ScrollTrigger.
- **SplitText** line reveals on display titles only (lines slide up out of a mask).
- **View transitions** between pages (Astro `ClientRouter`); a project's title
  morphs from the home page into its page header.
- **Shader traces** in `src/scripts/signal.ts` (plain WebGL, no library), with a
  canvas 2D fallback.
- Photos drift slightly against the scroll inside a look.
- Home chapters: decks deal in, then shuffle every few seconds (paused on hover
  or focus; the Shuffle button deals by hand). `src/scripts/deck.ts`.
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
  full width on project and team pages. Photos come from `photos/<section>/<slug>/`.
- Hobby pages (`/outside/<slug>/`, one per book on the shelf): the club's
  field with its scene (dimmed so copy reads), the crest as a still medallion beside
  the title (no coin here: its back face can't fit the name), the wide cover overlapping the field's edge, the story with a sticky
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
- A hobby's book cover uses its upright `spread:` photo, else its cover, else
  its first photo, set whole on the cloth. (The old After hours spreads, with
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
    three.js canvas (`src/scripts/board3d.ts`), imported only on click, of a GLB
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
    (`photos/teams/hpvdt/nexus/<slug>/cover.jpg`); until there is one, the card
    shows a "Photo to come" stand-in, never a KiCad render. The exploded view
    opens the page, then the write-up. Home and the HPVDT page link straight here.
  - Before and after (`Compare.astro`): two photos in one frame with a drag
    handle (a real range input). The frame takes the first photo's ratio; both
    are `contain`ed, so a mismatched pair is letterboxed. Used for the HPVDT
    telemetry board, KiCad layout to assembled board.
  - Bookcase on After hours (`src/scripts/book.ts`): replaced the record
    shelf (`shelf.ts`, retired 2026-12-16). Five spines fit one row on a
    390px phone, so phones get the same shelf.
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
