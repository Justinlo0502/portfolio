// Each project is a "look" with its own colour field, lookbook style.
// Looks are assigned in order down the home page; a project can pin one
// with `look: <name>` in its frontmatter.

export type Look = { name: string; bg: string; ink: string; accent: string; logoBg?: string };

export const LOOKS: Look[] = [
  // Muted, print-like colours: think two-colour record sleeves and old lab gear.
  { name: 'indigo', bg: '#2c3a63', ink: '#f1ece2', accent: '#e0b25a' },
  { name: 'clay', bg: '#b4573a', ink: '#f7f0e6', accent: '#1f1a16' },
  { name: 'moss', bg: '#4f5f47', ink: '#eeede2', accent: '#e0b25a' },
  { name: 'ochre', bg: '#d9a948', ink: '#1e1a13', accent: '#2c3a63' },
  { name: 'rose', bg: '#d9b9a6', ink: '#221a17', accent: '#b4573a' },
  { name: 'graphite', bg: '#26262a', ink: '#ece7dd', accent: '#e0b25a' },
]

export const LOOK_NAMES = LOOKS.map((l) => l.name) as [string, ...string[]];

export function lookFor(index: number, pinned?: string): Look {
  return LOOKS.find((l) => l.name === pinned) ?? LOOKS[index % LOOKS.length];
}

export function lookStyle(l: Look) {
  return `--look:${l.accent};--bg:${l.bg};--fg:${l.ink};background:${l.bg};color:${l.ink}`;
}

// Background signal shape per kind of work.
export function waveFor(domain: 'hardware' | 'software' | 'both') {
  return domain === 'hardware' ? 'analog' : domain === 'software' ? 'digital' : 'mixed';
}
