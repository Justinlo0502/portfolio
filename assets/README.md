# Photos

**Drop photos into a folder here and the website updates itself.** No code, no
frontmatter, no Claude needed.

```
assets/
  projects/fpga-synthesizer/   ->  gallery on the FPGA synth page
  teams/hpvdt/                 ->  gallery on the HPVDT page
  outside/dragon-boat/         ->  a row of prints on After hours
```

## How to add photos

**On a computer:** open the folder on github.com, click **Add file → Upload files**,
drag photos in, click **Commit changes**. That's it.

**On a phone:** open the folder in your browser (not the GitHub app, which can't
upload), tap **Add file → Upload files**, pick photos, then **Commit changes**.

Vercel rebuilds the site as soon as you commit, so the photos are live in about
two minutes. Full-size phone photos are fine: the site resizes and compresses them.

## Nice to know

- **Order** is by file name. Phone photos are already in shooting order. To force an
  order, rename them `01-...`, `02-...`.
- **Logos:** any file whose name starts with `logo` (`logo.png`, `logo-skule-nite.png`) is a
  team or club logo, not a photo. It's shown as an object on the page (a coin, the record
  sleeve or label, or a badge by the title) instead of in the gallery.
- **Cover:** name a photo `cover.jpg` to make it the big photo at the top. Otherwise
  the first photo is the cover (unless the write-up already picked one).
- **Captions and order (best way):** a `captions.txt` in the folder, one line per
  photo: `IMG_2041.jpg: what's happening`. Leave it empty after the colon for no
  caption. **The order of the lines is the order of the slideshow**, so cut and
  paste a line to move a photo. Lines starting with `#` are notes and never show.
  Dragon boat and Photography already have one, with a note above each line
  saying which photo it is.
- **Captions from file names:** a descriptive file name becomes the caption, so
  `03-first-power-on.jpg` shows "First power on". Camera names like `IMG_2041.jpg`
  get no caption. To caption without renaming, add a `captions.txt` in the folder:
  ```
  IMG_2041.jpg: Rev B, first power-on
  IMG_2043.jpg: Scope trace of the first note
  ```
  (On GitHub: **Add file → Create new file**, name it `captions.txt`.)
- **iPhone HEIC photos** are converted to JPG automatically a minute after upload.
- **Removing a photo:** open it on GitHub, click **⋯ → Delete file**, commit.
- **Formats:** JPG, PNG, WebP, AVIF, HEIC. Keep each file under 25 MB (GitHub's
  upload limit).

## Videos

**Drop videos in the same folders, the same way as photos, then tell Claude in the
project chat: "upload my new videos".** Claude uploads each one to your YouTube
channel as **unlisted**, gives it a title from what's in the clip, adds it to the
unlisted "Portfolio clips" playlist, puts it on the page as a muted looping clip,
and removes the raw file from this folder. No API, no extra cost.

- It runs in the Claude desktop app's browser on your computer, so the app needs to
  be open and you need to be signed in to YouTube there (you already are).
- **25 MB limit on github.com**, roughly 20 seconds of 1080p iPhone video. For
  longer clips, send the video to Claude in the project chat instead (it can push
  files up to 100 MB), or export a 720p copy first.
- Want a different title, or a clip removed? Just say so in the chat.
- Formats: MOV, MP4, M4V, WebM.

- **A new project** needs a write-up first, so ask Claude to start one; its folder
  name here must match the project's folder name in `src/content/projects/`.

## Changing the words: content.md

Every folder here is one page of the site, and its `content.md` is **everything
that page says**, in plain text. Photos show up as markers like
`> **Figure 2** · IMG_7195.JPEG: caption`, not as pictures.

1. Open `content.md` (on GitHub: the pencil icon) and change anything: fix a
   sentence, add a paragraph, edit a caption, move a figure line to move the
   photo, delete a figure line to take the photo out of the text.
2. Leave notes for Claude in square brackets: `[make this sound better]`,
   `[fill in the specs from the repo]`. Turn a name into a link with
   `Jaden [https://linkedin.com/in/...]`. Add a photo with a new figure line
   naming the file.
3. Tell Claude: **`/update-asset-content-all`**. It finds every `content.md` you
   changed, puts the changes on the website, and rewrites each `content.md` to
   match, so it always shows what's live.

**Rough notes instead of finished text?** Put them in the folder's `CLAUDE.md`:
drafts, "audit the repo", "use the final report", "cover.jpg is the cover",
"[edit this, it sounds terrible]". Then tell Claude
**`/update-claude-content healfy`**. It writes your notes into `content.md`
(and fills technical parts from the sources you named), puts that on the
website, and trims `CLAUDE.md` down to the instructions that hold every time.
Anything personal it can't know comes back as a `TODO(Justin)` in `content.md`.

`README.md` is this upload help.

## Photos inside the write-up

Each project page reads like an article, with photos placed between the
paragraphs. The text lives in `src/content/projects/<slug>/index.mdx` (teams:
`src/content/teams/<slug>/index.mdx`), and a photo from this folder goes in with
one line:

```
<Figure src="IMG_7195.JPEG" caption="Subsystem B, fully stuffed." />
```

- `src` is the file name in this folder (subfolders work: `nexus/telemetry/assembled.JPEG`).
- Two or three side by side: wrap them in `<Figures> ... </Figures>`.
- A video clip: `<Clip file="demo.MP4" url="https://youtube.com/shorts/..." upright caption="..." />`.
- Before and after, with a handle to drag between them:
  `<Compare before="layout.PNG" after="assembled.JPEG" beforeLabel="KiCad" afterLabel="Assembled" caption="..." />`.
  Photos of different shapes are letterboxed, never cropped.
- An exploded view of a real board's layers that opens as you scroll:
  `<Board slugs={['hpvdt-motherboard-rev0', 'hpvdt-motherboard-rev1']} caption="..." />`.
  The layers are traced from the KiCad file; ask Claude to "add a board view for
  <project>" and it runs `scripts/kicad/extract.py` on the .kicad_pcb file.
  Until `url` is filled in, nothing shows on the live site.
- A block diagram: `<Diagram name="system" caption="..." />`. `name` is a file in
  `src/data/diagrams/`, which also draws the copy in `docs/`; ask Claude to add or
  change one.
- A photo placed in the text doesn't repeat in the gallery at the bottom.
- Lines like `{/* TODO(Justin): ... */}` are notes to you and never show.
- `assets/work/<company>/` works the same way for the Experience pages.

The story behind the photos (what happened, why it mattered) still comes from you.
Ask Claude: "write a build log for fpga-synthesizer from the new photos" and it will
draft one in your voice.

## HPVDT board covers

Each Nexus board has its own page. Its cover is a photo of the real board:
upload it as `assets/teams/hpvdt/nexus/<board>/cover.jpg`, where `<board>` is
`motherboard`, `telemetry`, `downlink`, `speed-cadence`, `power-meter`,
`roll-over`, `lighting` or `heart-rate`. It shows on the home page, the HPVDT
page and the top of that board's page.

