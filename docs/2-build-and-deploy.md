# Build and deploy

[Back to the overview](README.md)

"Build" means turning the repo into finished web pages. "Deploy" means putting them online.

<picture><source media="(max-width: 640px)" srcset="diagrams/build-phone.svg"><img src="diagrams/build.svg" alt="Block diagram of the build: a push reaches Vercel, Astro checks and renders the pages, and a successful result goes live while a failed one changes nothing." width="100%"></picture>

## From push to live

1. A push (new saved changes arriving on GitHub) wakes Vercel.
2. Vercel installs the project's packages and runs `npm run build`, which runs `astro build`.
3. Fonts are downloaded, so the site can serve its own copies.
4. Astro reads the content and checks each entry's fields against [a list of rules](../src/content.config.ts).
5. Photo folders are matched to their pages ([src/photos.ts](../src/photos.ts)).
6. Every page is written out as a plain HTML file.
7. Photos are resized and compressed to WebP, a small web image format.
8. If all of that worked, the result goes live on Vercel's edge network.

There is no database, no server code and no admin panel. Only files.

## Previews and the live site

| Where the change is | What you get |
|---|---|
| Any branch other than `main` | a private preview link to check first |
| `main` | the live site |

Pages marked `draft: true` show up only on your own computer (`npm run dev`), not in the built site.

## If the build fails

Nothing changes. The last good version stays up, and visitors never notice.

## The photo converter

A GitHub Action (a small job GitHub runs for you) watches `main` for HEIC photos in `assets/`.
It converts them to JPG and commits the result, which starts another build.

## The domain

`www.justinchlo.ca` is registered at Porkbun. Its DNS (the internet's address book) points at Vercel.
The address without `www` redirects to the one with it.

## If a deploy goes red

1. Open the failed deployment on Vercel and read the last lines of the build log.
2. It usually names the file and the field. Fix that file and commit again.
3. In the block between the `---` lines, check for a deleted line, a broken quote or an odd date.
4. `status` must be `complete`, `in-progress` or `placeholder`.
5. A `videos:` entry needs a full web address. A link needs `https://`, `/` or `#` at the start.
6. A `cover:` or gallery photo named in that block must still exist. Check spelling and capitals.
7. In the article text, a stray `<` or `{`, or an unclosed tag, stops the build.
8. Outside (After hours) write-ups cannot use `<Figure>` or `<Clip>`.
9. If the log complains about fonts, it may be the font service. Redeploy once.

A green build can still hide one thing: a `<Figure>` pointing at a missing photo only logs a warning.
The photo just does not appear. Search the log for `[Figure] no photo`.

To test on your own computer: `npm install` once, then `npm run build`.
