// Record shelf on the After hours intro (src/pages/outside/index.astro).
// Pointing at a spine (or focusing it) slides that record out; the rest close.
// On touch, the first tap on a closed spine opens it and a second tap follows
// its link down to the hobby. Listeners are delegated, so nothing to clean up.
let bound = false;

function open(rec: HTMLElement) {
  const shelf = rec.closest('[data-shelf]');
  shelf?.querySelectorAll<HTMLElement>('[data-rec]').forEach((r) => {
    const on = r === rec;
    r.classList.toggle('open', on);
    r.querySelector('.spine')?.setAttribute('aria-expanded', String(on));
  });
}

export function initShelves() {
  if (bound) return;
  bound = true;
  const recOf = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('[data-shelf] [data-rec]');
  document.addEventListener('pointerover', (e) => {
    if ((e as PointerEvent).pointerType !== 'mouse') return;
    const rec = recOf(e);
    if (rec && !rec.classList.contains('open')) open(rec);
  });
  document.addEventListener('focusin', (e) => {
    const rec = recOf(e);
    if (rec) open(rec);
  });
  document.addEventListener('click', (e) => {
    const spine = (e.target as HTMLElement).closest?.('[data-shelf] .spine');
    const rec = spine && recOf(e);
    if (rec && !rec.classList.contains('open')) { e.preventDefault(); open(rec); }
  }, true);
}
