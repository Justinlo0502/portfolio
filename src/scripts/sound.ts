// UI sound, synthesised with Web Audio: no audio files to download.
// Everything is a small mechanical click, like a good keyboard switch:
//   tap     one crisp click, for buttons
//   shuffle a paper flick as the top card leaves, a soft click as it tucks in
//   turn    press-and-release (two clicks) when you change page
//   on/off  a switch flicked up, or down
//
// Rules: nothing plays until the visitor has clicked, tapped or pressed a key
// (the AudioContext is only created then). The choice is remembered in
// localStorage. With no saved choice, sound starts on, except under
// prefers-reduced-motion, where it starts off.

const KEY = 'sound';
const LEVEL = 0.5;

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

function readPref(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'on') return true;
    if (v === 'off') return false;
  } catch {}
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let enabled = readPref();

export const soundEnabled = () => enabled;

export function setSound(on: boolean) {
  enabled = on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
  document.documentElement.dataset.sound = on ? 'on' : 'off';
  if (on) { unlock(); play('on'); } else play('off', true);
}

// Called from the first real gesture. Browsers only let audio start from one.
function unlock() {
  if (!ac) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = LEVEL;
    // Round off the top end so nothing sounds digital.
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 6500;
    master.connect(tone).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

// A tactile button click: a very short bright snap with a small body under it.
// pitch moves the whole click up or down; level scales it.
function click(t: number, pitch = 1, level = 1) {
  const a = ac!, out = master!;
  const n = a.createBufferSource(), hp = a.createBiquadFilter(), ng = a.createGain();
  n.buffer = noise;
  hp.type = 'bandpass'; hp.frequency.value = 3800 * pitch; hp.Q.value = 1.2;
  env(ng, t, 0.22 * level, 0.0008, 0.012);
  n.connect(hp).connect(ng).connect(out);
  n.start(t); n.stop(t + 0.03);

  const o = a.createOscillator(), g = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(1400 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(600 * pitch, t + 0.02);
  env(g, t, 0.1 * level, 0.0008, 0.022);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + 0.04);
}

// A card flicked off the top: a short paper swish that rises in pitch.
function flick(t: number) {
  const a = ac!, out = master!;
  const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  n.buffer = noise;
  f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(4200, t + 0.16);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  n.connect(f).connect(g).connect(out);
  n.start(t); n.stop(t + 0.22);
}

// A hardcover: a low board thump (a falling sine and a muffled noise puff), a
// short creak of the spine, then a few paper rustles as the pages settle.
function thump(t: number, level = 1) {
  const a = ac!, out = master!;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  env(g, t, 0.45 * level, 0.003, 0.18);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + 0.22);
  const n = a.createBufferSource(), lp = a.createBiquadFilter(), ng = a.createGain();
  n.buffer = noise;
  lp.type = 'lowpass'; lp.frequency.value = 320;
  env(ng, t, 0.35 * level, 0.002, 0.07);
  n.connect(lp).connect(ng).connect(out);
  n.start(t); n.stop(t + 0.1);
}
function rustle(t: number, count: number, level = 1) {
  const a = ac!, out = master!;
  let at = t;
  for (let i = 0; i < count; i++) {
    const n = a.createBufferSource(), bp = a.createBiquadFilter(), hp = a.createBiquadFilter(), g = a.createGain();
    n.buffer = noise;
    bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.value = 3000 + Math.random() * 3000;
    hp.type = 'highpass'; hp.frequency.value = 1500;
    const decay = 0.04 + Math.random() * 0.05;
    env(g, at, (0.12 - i * 0.015) * level, 0.005, decay);
    n.connect(bp).connect(hp).connect(g).connect(out);
    n.start(at, Math.random() * 0.3); n.stop(at + decay + 0.02);
    at += 0.04 + Math.random() * 0.05;
  }
}
function creak(t: number) {
  const a = ac!, out = master!;
  const n = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
  n.buffer = noise;
  bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.exponentialRampToValueAtTime(1400, t + 0.22);
  env(g, t, 0.1, 0.03, 0.25);
  n.connect(bp).connect(g).connect(out);
  n.start(t); n.stop(t + 0.3);
}

export type Cue = 'tap' | 'shuffle' | 'turn' | 'on' | 'off' | 'book-open' | 'book-close';

export function play(cue: Cue, force = false) {
  if ((!enabled && !force) || !ac || !master || ac.state !== 'running') return;
  const t = ac.currentTime + 0.005;
  if (cue === 'tap') click(t);
  else if (cue === 'shuffle') { flick(t); click(t + 0.5, 0.8, 0.6); } // slide-off, then tuck-in
  else if (cue === 'turn') { click(t, 0.85); click(t + 0.07, 0.7, 0.55); } // press and release of a switch
  else if (cue === 'book-open') { creak(t); rustle(t + 0.18, 5); thump(t + 0.78, 0.7); }   // spine gives, pages fan, cover lands
  else if (cue === 'book-close') { rustle(t, 3, 0.7); thump(t + 0.6); }
  else if (cue === 'on') { click(t, 1.15); click(t + 0.06, 1.3, 0.6); }
  else click(t, 0.75, 0.8);
}

let wired = false;

// Event wiring. Runs once; the listeners sit on document, so they survive
// view transitions.
export function initSound() {
  document.documentElement.dataset.sound = enabled ? 'on' : 'off';
  if (wired) return;
  wired = true;

  const first = () => { if (enabled) unlock(); };
  document.addEventListener('pointerdown', first, { capture: true });
  document.addEventListener('keydown', first, { capture: true });

  document.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest('button, [role="button"], summary');
    if (!el || el.closest('[data-sound-toggle]')) return;
    if ((el as HTMLButtonElement).disabled) return;
    play(el.matches('[data-deck-next]') ? 'shuffle' : 'tap');
  });

  // Page changes inside the site: one vibraphone note for where you're going.
  document.addEventListener('astro:before-preparation', (e: any) => {
    const to: URL | undefined = e.to;
    // A book growing into its page (After hours) has its own sound.
    if (to && to.pathname !== location.pathname && !document.documentElement.classList.contains('bk-cut')) play('turn');
  });
}
