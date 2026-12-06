# Photos

**Drop photos into a folder here and the website updates itself.** No code, no
frontmatter, no Claude needed.

```
photos/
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

**Drop videos in the same folders, the same way as photos.** A few minutes later
they're on the page as silent looping clips, titled.

What happens after you commit (the "Process videos" Action, under the Actions tab):

1. The video is shrunk to a small silent web clip (720p, no sound, at most 60
   seconds, location data removed). A 10-second phone clip ends up around 1–2 MB.
   The original upload is deleted.
2. Claude looks at a few frames and writes a short title into the folder's
   `captions.txt`, with a note above it. Edit or empty it like any caption, and
   move its line to change the order of the clips.
3. Vercel redeploys and the clip shows in the page's video row.

Good to know:

- **25 MB limit on github.com.** That's roughly 20 seconds of 1080p iPhone video.
  For longer clips, export a smaller copy first (iPhone: set Camera → Record Video
  to 1080p 30 fps; Mac Photos: File → Export → Movie Quality 720p), or send the
  video to Claude in the project chat and it will add it for you.
- **Formats:** MOV, MP4, M4V, WebM, MKV. iPhone HDR is converted to normal colour.
- **Removing a clip:** delete the `.mp4` and its line in `clips.json` (or ask Claude).
- **Titles need a key:** the Action uses the `ANTHROPIC_API_KEY` repository secret.
  Without it, clips still appear, just with no title.
- **Long videos with sound** (talks, demos with narration) are better on YouTube:
  put the link under `videos:` in the write-up.
- **A new project** needs a write-up first, so ask Claude to start one; its folder
  name here must match the project's folder name in `src/content/projects/`.

The story behind the photos (what happened, why it mattered) still comes from you.
Ask Claude: "write a build log for fpga-synthesizer from the new photos" and it will
draft one in your voice.
