# In the browser

[Back to the overview](README.md)

Everything here happens on the visitor's device. The server only hands out files.

<picture><source media="(max-width: 640px)" srcset="diagrams/browser-phone.svg"><img src="diagrams/browser.svg" alt="Block diagram of the visitor's browser: the HTML page arrives first, shared scripts add motion and drawings, and heavier parts load only when needed." width="100%"></picture>

## What loads, in order

1. **The page itself.** Plain HTML and styling, so words appear without waiting for effects.
2. **Fonts and photos.** Most photos further down wait until you get close.
3. **The shared scripts**, the same on every page:
   - Lenis for smooth scrolling.
   - GSAP (an animation library) for things that move as you scroll.
   - The "signal" traces, a WebGL shader (a tiny program on the graphics chip).
   - Small pieces for the photo strip, slideshows and the After hours bookshelf.
4. **The background scene** of an engineering page, a canvas (drawing surface) animation. Only that page's scene is fetched.
5. **Videos**, streamed from YouTube when you get near them.
6. **Circuit boards.** Where a board has a 3D model, it and three.js (a 3D library) load as the figure approaches.

Moving between pages swaps the content without a full reload.
Pointing at a link may fetch that page early, so it opens quickly.
On the bookshelf, hobby pages are fetched quietly while the browser is idle.

## What waits for you

| Thing | Loads or starts when |
|---|---|
| Click sounds (Web Audio, made in code) | your first click, tap or key press |
| Book sound recordings | you reach for a book, after that first press |
| A board's flat layer drawings, when it also has 3D | you press **Layers** |
| The locked board | you enter the right passcode |

One client board is behind a passcode.

## Reduced motion

Some people ask their device for less motion. The site listens.

- No smooth scrolling and no scroll reveals.
- The photo strip stands still, and you scroll it yourself.
- Slideshows do not advance on their own.
- Background drawings hold one frame. They may redraw when you move the pointer.
- A 3D board does not spin by itself.
- Books skip the opening animation and go straight to the page.
- Sound starts off, unless you turned it on before.

One exception to know about: the short muted video loops still play.

## Phones

- A **Menu** button opens the tabs full screen.
- Pages are simpler: fewer words up front, side columns become short rows.
- Scenes have an upright version, and the bookshelf opens one big page.
- Buttons are sized for thumbs. The details are in [DESIGN.md](../DESIGN.md).
