# Inbox

> Only want photos on a page? Skip the inbox and upload them into `photos/` instead:
> they go live on their own. Use the inbox when you want Claude to write a story.

Drop raw material here, one folder per story, then ask Claude to write it up.

```
inbox/
  fpga-synthesizer/        <- use the project's slug (its folder name in src/content/projects)
    IMG_2041.jpg           <- photos straight off your phone, any size, HEIC is fine
    demo.txt               <- a YouTube or Vimeo link
    notes.md               <- rough notes: bullets, voice-memo transcript, anything
```

Then say: "Write up inbox/fpga-synthesizer as a build log post" (or "...into the project page").
Claude converts and renames the photos, moves them next to the post, writes the MDX
in your voice with REVIEW notes where it's guessing, empties the inbox folder and opens
a pull request. Vercel builds a preview of it; merge when you're happy.

Upload from your phone with GitHub's "Add file > Upload files" on this folder, or just
attach photos in a chat with Claude.
