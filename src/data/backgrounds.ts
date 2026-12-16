// Which background scene each engineering page wears, in place of the signal
// traces. Scenes live in src/scripts/backgrounds/ (one file each); a page not
// listed here keeps the signal. Previews of every scene:
// https://claude.ai/artifact/Sn98yTJLo8B5hvow394vAL
export const PAGE_BACKGROUNDS: Record<string, string> = {
  // Design team, and every HPVDT board page.
  'teams/hpvdt': 'hpv-battle',          // Battle Mountain at dawn: a speedbike into the 200 m trap
  'boards/*': 'hpv-waterford',          // Waterford Hills, chase view over the hills
  // Experience.
  'experience/altera': 'agilex-package', // an Agilex package, signals flying between its tiles
  'experience/edl': 'edl-rover',         // Wall-E with the VCU inside, sending to the tower
  // Projects.
  'projects/humber-riscv': 'riscv-coherence',
  'projects/healfy': 'healfy-route',
  'projects/ece342-rc-rover': 'rover-drive',
  'projects/squat-depth-analyzer': 'squat-judges',
  'projects/ssb-demodulator': 'ssb-waterfall',
  'projects/christmas_ornament': 'ornament-snow',
  'projects/fpga-synthesizer': 'synth-keys',
};

export function sceneFor(section: 'teams' | 'boards' | 'experience' | 'projects', id: string): string | undefined {
  return PAGE_BACKGROUNDS[`${section}/${id}`] ?? PAGE_BACKGROUNDS[`${section}/*`];
}
