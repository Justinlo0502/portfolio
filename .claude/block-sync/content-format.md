# content.md format

`content.md` is the words of one page in plain Markdown, in page order, so
Justin can read it on GitHub (or his phone) and change anything without seeing
MDX, frontmatter or components. Photos and videos are **markers** that say which
file sits where, not embedded pictures.

## Layout

```markdown
# Squat Depth Analyzer

> Mirrors the live page /projects/squat-depth-analyzer. Edit anything here, then
> ask Claude to run `/update-asset-content-all`. Photos are markers
> (Figure 1, Figure 2...), not pictures.

**Deck:** Did that rep count? A sensor on my thigh, a soft-core CPU and ...

**Summary:** A powerlifting squat judge on the DE1-SoC, nicknamed ...

**Details**
- Status: complete
- Context: ECE243 Computer Organization, University of Toronto
- Role: Sensor interface, Arduino-to-FPGA link, graphics
- Tools: C, Nios V, DE1-SoC, Arduino, MPU6050
- Cover: cover.jpg
- Facts:
  - CPU: Nios V soft processor on the DE1-SoC
  - Display: VGA, 320×240, RGB565, double-buffered
- Links:
  - GitHub: https://github.com/Justinlo0502/go-deeper-please

> **REVIEW:** your partner shows up on GitHub as "wenjiajz". Add their name ...

---

In a powerlifting meet a squat only counts if ...

> **Video 1** · `IMG_7211.MP4` · [YouTube](https://youtu.be/4yGAEIf0-HU): Me testing it in the lab. ...

## The plan

> **Figure 1** · `block-diagram.png` · inset: Our proposal's block diagram. ...

An MPU6050 accelerometer straps to the lifter's thigh. ...

---

## Below the article

Photos in the folder that are not placed in the text. They show in the gallery
at the bottom of the page, in this order (captions come from captions.txt):

- `IMG_7300.jpg`: The board on the bench
- `IMG_7301.jpg` (no caption)

Videos at the bottom of the page:

- [Squat demo](https://youtu.be/...)
```

### Header

The `# Title`, then the frontmatter fields **a reader sees**, as `**Label:** value`
lines and a `**Details**` list. Skip fields that only steer the site (`tags`,
`domain`, `category`, `look`, `featured`, `draft`, `order`, `wave`, `rider`,
`scene`, `team`). Frontmatter `# REVIEW:` comments become `> **REVIEW:**` lines
at the end of the header. Fields per collection:

| Collection | Shown in the header |
|---|---|
| projects | title, deck, summary, date (as "Month YYYY"), status, context, role, tools, cover (frontmatter `cover:`, else the folder's `cover.*`, with its captions.txt caption), specs as **Facts**, links |
| teams | name, fullName, summary, role, start–end, tools, cover, links; then a `**Cards**` list, one item per `contributions` entry (name: summary, with its specs and links nested) |
| outside | title, where, summary, since, cover, facts, results (year · event · result), clipsLabel, links |

Outside pages render the article without `<Figure>`/`<Clip>` (the build fails on them): their photos go in the cover and the roll (captions.txt) and their videos in frontmatter `videos:` (with `clipsLabel`), so they only ever appear under **Below the article**.
| experience | company, role, team, location, start–end, about, summary, highlights, tools, links |
| boards (`src/content/boards/`) | name, summary, specs as **Facts**, repo, coverAlt, boardCaption |

Leave out a field that has no value, unless it is one Justin is likely to fill
(deck, role) – then show it empty: `**Deck:**`.

### Body

One `---` after the header, then the article in page order. Paragraphs are one
line each (no hard wraps) so they edit cleanly on a phone. Headings, lists,
bold, italics, links and `code` stay exactly as Markdown.

| On the page (MDX) | In content.md |
|---|---|
| `<Figure src="a.png" caption="C" />` | ``> **Figure 1** · `a.png`: C`` |
| `<Figure src="a.png" size="inset" caption="C" />` | ``> **Figure 1** · `a.png` · inset: C`` |
| `<Figure ... alt="A" />` (alt differs from caption) | append ` (alt: A)` |
| `<Figures caption="R">` with 2–3 children | `> **Figures 2–4, side by side**: R` then one `> - **Figure 2** · ...` line per child (clips inside use the Video form) |
| `<Clip file="f.MP4" url="U" caption="C" />` | ``> **Video 1** · `f.MP4` · [YouTube](U): C`` |
| `<Clip ... upright sound start={12} end={30} />` | add ` · upright`, ` · with sound`, ` · 0:12–0:30` before the colon |
| `<Clip file="f.MP4" />` with no `url` | ``> **Video 1** · `f.MP4` · not uploaded yet: C`` |
| `{/* TODO(Justin): X */}` | `> **TODO(Justin):** X` |
| `{/* REVIEW: X */}` | `> **REVIEW:** X` |
| `<Compare before="a" after="b" beforeLabel="X" afterLabel="Y" caption="C" />` | ``> **Before/after** · `a` (X) → `b` (Y): C`` |
| `<Board slugs={[...]} caption="C" />` (3D board viewer) | ``> **3D board** · `slug`: C`` |
| `<Diagram name="system" caption="C" />` (block diagram from `src/data/diagrams/`) | ``> **Diagram** · `system`: C`` |
| `<details><summary>S</summary> ... </details>` | `> **Dropdown: S**` then `>` and the dropdown's paragraphs, each prefixed `> ` |
| A section owned by a sub-block | the heading, then ``> **This section lives in `nexus/motherboard/content.md`.**`` |

Figures are numbered 1, 2, 3... and videos 1, 2, 3... separately, in page order,
renumbered on every rewrite. Inside a group each child keeps its own number.

### Below the article

After a final `---`, list what the page shows under the article and that
Justin might want to pull into the text: folder photos not placed inline (in
gallery order: `captions.txt` order first, then by file name; skip `logo*`
files), and frontmatter `videos:` at the bottom. Leave the section out if both
lists are empty.

## What Justin can write

Anything in the file can be edited in place. On top of that:

| Justin writes | Claude does |
|---|---|
| Changed or new sentences, headings, header values | Puts them on the page, keeping his wording (typos fixed). |
| `[a note in square brackets]` | Treats it as an instruction ("[make this sound better]", "[fill in from the repo]", "[link the roll-over project]"), does it, removes the note. Markdown links `[text](url)` and the markers above are not notes. |
| `Jaden [https://linkedin.com/in/...]` | Makes "Jaden" a link to that URL. |
| A marker line with a new file: ``> **Figure** · `IMG_1234.jpg`: caption`` (number optional), or plainly `[Figure: IMG_1234.jpg, caption ...]` | Places that photo there; renumbers. |
| `· inset` or `· tall` added to a figure | Sets the size (default is wide, the full column). |
| Several figure lines put under a `**Figures, side by side**` line | Groups them in `<Figures>`. |
| A figure line moved (cut and paste) | Moves the photo. |
| A figure line deleted | Takes the photo out of the text; it returns to the gallery below. The file is kept. To remove a photo from the site, he writes `[delete IMG_1234.jpg]`. |
| A video marker for a raw clip in the folder | Adds a `<Clip>` without a URL; the upload to YouTube happens per the repo `CLAUDE.md` when he asks for it. |
| A caption edited under **Below the article** | Updates `captions.txt`. A line moved there reorders the gallery. |
| Text written under a `REVIEW:` or `TODO(Justin):` | Uses it as the answer, removes the question. |

## Translating to the page

- Header values go back to frontmatter, keeping YAML types (lists stay lists,
  dates stay `YYYY-MM-DD`; "Month YYYY" becomes the 1st of that month unless the
  page already had a more exact date in that month).
- Body paragraphs are wrapped at about 80 columns in the MDX, matching the
  existing files.
- Figure and video markers become the components in the table above, with the
  file path relative to the block folder (`nexus/telemetry/assembled.JPEG`).
- Notes and answered questions never reach the page as text.
- `about.astro`: replace the text inside the existing elements only.
