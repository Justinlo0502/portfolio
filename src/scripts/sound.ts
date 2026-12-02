// UI sound, synthesised with Web Audio: no audio files to download.
// The palette borrows from a jazz rhythm section, played quietly:
//   tap     a sax key pad closing (soft low thock), for buttons
//   shuffle a card flicked off the deck, then tucked in at the back
//   turn    one vibraphone note per page; each tab owns a note of a
//           D-flat 6/9 chord, so moving around the site plays a voicing
//   on/off  two notes up a fifth when sound turns on, one low note when off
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

// Sax key pad: a low sine that drops in pitch, with a breath of felt.
function tap(t: number, level = 1) {
  const a = ac!, out = master!;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(210, t);
  o.frequency.exponentialRampToValueAtTime(95, t + 0.06);
  env(g, t, 0.32 * level, 0.003, 0.07);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + 0.1);

  const n = a.createBufferSource(), f = a.createBiquadFilter(), ng = a.createGain();
  n.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.9;
  env(ng, t, 0.05 * level, 0.002, 0.025);
  n.connect(f).connect(ng).connect(out);
  n.start(t); n.stop(t + 0.05);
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
  g.gain.exponentialRampToValueAtTime(0.11, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  n.connect(f).connect(g).connect(out);
  n.start(t); n.stop(t + 0.22);
}

// Vibraphone: two-operator FM with a bright strike that mellows,
// plus a slow tremolo like the vibes' motor.
function vibes(t: number, freq: number, level = 1, length = 1.6) {
  const a = ac!, out = master!;
  const car = a.createOscillator(), mod = a.createOscillator(), modGain = a.createGain();
  car.frequency.value = freq;
  mod.frequency.value = freq * 3.5;
  modGain.gain.setValueAtTime(freq * 1.2, t);
  modGain.gain.exponentialRampToValueAtTime(freq * 0.02, t + 0.4);
  mod.connect(modGain).connect(car.frequency);

  const g = a.createGain();
  env(g, t, 0.13 * level, 0.004, length);
  const trem = a.createOscillator(), tremGain = a.createGain(), tremBus = a.createGain();
  trem.frequency.value = 5.2;
  tremGain.gain.value = 0.25;
  tremBus.gain.value = 0.75;
  trem.connect(tremGain).connect(tremBus.gain);

  car.connect(g).connect(tremBus).connect(out);
  for (const o of [car, mod, trem]) { o.start(t); o.stop(t + length + 0.1); }
}

// D-flat 6/9 voicing, one note per tab. Home is the root.
const NOTES: Record<string, number> = {
  '': 277.18,          // Db4
  experience: 349.23,  // F4
  teams: 415.3,        // Ab4
  academic: 466.16,    // Bb4
  personal: 311.13,    // Eb4
  projects: 311.13,
  outside: 554.37,     // Db5
  journal: 622.25,     // Eb5
};
const noteFor = (path: string) => NOTES[path.split('/').filter(Boolean)[0] ?? ''] ?? 277.18;

export type Cue = 'tap' | 'shuffle' | 'on' | 'off' | { turn: string };

export function play(cue: Cue, force = false) {
  if ((!enabled && !force) || !ac || !master || ac.state !== 'running') return;
  const t = ac.currentTime + 0.005;
  if (cue === 'tap') tap(t);
  else if (cue === 'shuffle') { flick(t); tap(t + 0.5, 0.55); } // matches the deck's slide-off and tuck-in
  else if (cue === 'on') { vibes(t, 277.18, 0.9, 0.9); vibes(t + 0.11, 415.3, 0.9, 1.3); }
  else if (cue === 'off') vibes(t, 207.65, 0.7, 0.7);
  else vibes(t, noteFor(cue.turn), 0.8);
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
    if (to && to.pathname !== location.pathname) play({ turn: to.pathname });
  });
}
