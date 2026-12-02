// Each project is a "look" with its own colour field, lookbook style.
// Looks are assigned in order down the home page; a project can pin one
// with `look: <name>` in its frontmatter.

export type Look = { name: string; bg: string; ink: string; accent: string };

export const LOOKS: Look[] = [
  { name: 'cobalt', bg: '#2433ff', ink: '#f3f2ee', accent: '#d6ff3d' },
  { name: 'vermilion', bg: '#ff4f1a', ink: '#15110f', accent: '#15110f' },
  { name: 'board', bg: '#0c5a45', ink: '#eef3e6', accent: '#d6ff3d' },
  { name: 'lime', bg: '#d6ff3d', ink: '#121212', accent: '#2433ff' },
  { name: 'lilac', bg: '#c9b8ff', ink: '#16161a', accent: '#ff4f1a' },
  { name: 'carbon', bg: '#17171a', ink: '#f1f0ec', accent: '#ff4f1a' },
];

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
