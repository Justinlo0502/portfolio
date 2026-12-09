// The honest footnote under a board's 3D model: parts drawn with no model, and
// parts shown with a generic body of the same package. Same refs grouped.
interface Missing { ref: string; part: string; model: string }
interface StandIn { ref: string; part: string; stand_in: string }
const pretty = (m: string) => m.replace(/^USB_C_Receptacle_/, 'USB-C ').replace(/^(JST_\w+?)_/, '$1 ').replace(/_1x\d+_P.*$/, '').replace(/_/g, ' ');
function group<T>(xs: T[], key: (x: T) => string) {
  const g = new Map<string, T[]>();
  for (const x of xs) g.set(key(x), [...(g.get(key(x)) ?? []), x]);
  return [...g.values()];
}
export function gaps(missing: Missing[] = [], standIns: StandIn[] = []): string[] {
  const out: string[] = [];
  const miss = group(missing, (m) => m.model).map((g) => `${g.map((m) => m.ref).join(', ')} (${pretty(g[0].model)})`);
  if (miss.length) out.push(`Not shown, no public 3D model yet: ${miss.join('; ')}.`);
  if (standIns.length) out.push(`Generic body of the same package: ${standIns.map((m) => m.ref).join(', ')}.`);
  return out;
}
