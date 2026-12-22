// Each project is a "look" with its own colour field, lookbook style.
// Looks are assigned in order down the home page; a project can pin one
// with `look: <name>` in its frontmatter.

export type Look = { name: string; bg: string; ink: string; accent: string; accent2?: string; logoBg?: string; mark?: string };
// mark: colour for drop caps and figure numbers on the paper-coloured article, when `bg` is too pale to read there.

export const LOOKS: Look[] = [
  // Muted, print-like colours: think two-colour record sleeves and old lab gear.
  { name: 'indigo', bg: '#2c3a63', ink: '#f1ece2', accent: '#e0b25a' },
  { name: 'clay', bg: '#b4573a', ink: '#f7f0e6', accent: '#1f1a16' },
  { name: 'moss', bg: '#4f5f47', ink: '#eeede2', accent: '#e0b25a' },
  { name: 'ochre', bg: '#d9a948', ink: '#1e1a13', accent: '#2c3a63' },
  { name: 'rose', bg: '#d9b9a6', ink: '#221a17', accent: '#b4573a' },
  { name: 'graphite', bg: '#26262a', ink: '#ece7dd', accent: '#e0b25a' },
]

// Clubs and teams wear their own colours, muted to sit with the print palette
// (pinned with `look:`; never handed out in rotation).
export const CLUB_LOOKS: Look[] = [
  // Iron Dragons crest: navy field, yellow and red.
  { name: 'iron', bg: '#262a58', ink: '#f2ebd7', accent: '#e6c13f', accent2: '#cf4b33' },
  // Skule Orchestra: the hard-hat green from the wordmark, with brass.
  { name: 'orchestra', bg: '#2c5240', ink: '#efe9da', accent: '#e0b25a', accent2: '#1d1b18' },
  // Christmas (the PCB ornaments): deep pine, holly-berry red lights, gold.
  { name: 'evergreen', bg: '#1d3a2c', ink: '#f3ecdc', accent: '#d2453a', accent2: '#e6bf5a' },
  // This website: the pale green of an engineering pad, pencil lines, red-pencil corrections.
  { name: 'engpad', bg: '#cdd6bb', ink: '#22301f', accent: '#a8442c', accent2: '#2c3a63', mark: '#a8442c' },
];

export const LOOK_NAMES = [...LOOKS, ...CLUB_LOOKS].map((l) => l.name) as [string, ...string[]];

export function lookFor(index: number, pinned?: string): Look {
  return [...LOOKS, ...CLUB_LOOKS].find((l) => l.name === pinned) ?? LOOKS[index % LOOKS.length];
}

export function lookStyle(l: Look) {
  return `--look:${l.accent};--look2:${l.accent2 ?? l.accent};--bg:${l.bg};--fg:${l.ink};background:${l.bg};color:${l.ink}`;
}

// Background signal shape per kind of work. `domain` is free text, so look for
// the words in it: hardware/electrical alone -> analog, software alone -> digital,
// both (or neither) -> mixed.
export function waveFor(domain: string = '') {
  const d = domain.toLowerCase();
  const hw = /hardware|electrical|pcb|analog/.test(d);
  const sw = /software|firmware|full-stack|web|ai\b/.test(d);
  if (d === 'both' || (hw && sw)) return 'mixed';
  return hw ? 'analog' : sw ? 'digital' : 'mixed';
}
