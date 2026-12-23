// "What Claude reads before touching anything": one helper, a rack of skill cards, and Justin with the veto.
// Where along Claude's side a wire lands, so every wire into it runs straight.
const at = (side, y, top, height) => [side, (y - top) / height];
const wide = (side, y) => at(side, y, 44, 436);
const tall = (y) => at('r', y, 14, 718);

export default {
  name: 'skills',
  title: 'What Claude reads before touching anything',
  alt: 'Claude Code takes Justin’s ask, the house rules in CLAUDE.md, the design brief in DESIGN.md and a rack of skills, then puts its work on a branch with a preview that Justin either merges or sends back for another try.',
  zones: {
    skills: { label: 'SKILLS' },
  },
  blocks: {
    ask: { label: 'Justin’s ask', sub: 'plain words', kind: 'person', note: 'Whatever Justin typed. It ranges from a careful list to “make it cooler”.' },
    rules: { label: 'CLAUDE.md', sub: 'house rules', kind: 'store', note: 'The house rules: never crop a photo, never invent a story, and keep Justin’s steps simple.' },
    brief: { label: 'DESIGN.md', sub: 'the brief', kind: 'store', note: 'How the site should look and feel. When a skill disagrees with it, the skill loses.' },
    claude: { tone: 'ochre', label: 'Claude\nCode', sub: 'reads,\nthen types', note: 'Reads the rules first, picks up whichever cards fit the job, then does the work.' },
    taste: { tone: 'rose', label: 'Design taste', sub: 'frontend-design,\nimpeccable, ui-ux-pro-max,\nemil-design-eng,\nextract-design', note: 'For not looking like a template. Extract-design is the one that studies other people’s websites, politely.' },
    motion: { tone: 'sky', label: 'Motion', sub: 'gsap-core, gsap-timeline,\ngsap-plugins, gsap-utils,\ngsap-scrolltrigger,\ngsap-performance,\ngsap-frameworks', note: 'GSAP’s own guides for making things move smoothly. The frameworks one mostly sits this site out.' },
    checking: { tone: 'clay', label: 'Checking', sub: 'web-design-guidelines', note: 'A usability checklist to run over a screen before calling it done.' },
    words: { tone: 'moss', label: 'Justin’s words', sub: 'update-claude-content,\nupdate-asset-content-all', note: 'Two skills written for this site. They move words from notes and content.md onto the pages.' },
    branch: { label: 'Branch', sub: 'a side copy', kind: 'store', note: 'The work lands on a side copy with a pull request, so the live site is not touched.' },
    preview: { label: 'Preview', sub: 'private link', kind: 'screen', note: 'Vercel builds the branch into a private copy of the site to click around in.' },
    look: { label: 'Good?', kind: 'decision', note: 'Justin looks, on a phone and on a laptop. Skills can advise. They do not get a vote.' },
    merge: { label: 'Merge', sub: 'goes live', kind: 'person', note: 'Justin presses the button and the change joins the live copy. Nobody else presses it.' },
  },
  wires: {
    asks: { from: 'ask', to: 'claude', step: 1 },
    house: { from: 'rules', to: 'claude', step: 1 },
    design: { from: 'brief', to: 'claude', label: 'wins', step: 1 },
    useTaste: { from: 'taste', to: 'claude', style: 'control', step: 2 },
    useMotion: { from: 'motion', to: 'claude', style: 'control', step: 2 },
    useCheck: { from: 'checking', to: 'claude', style: 'control', step: 2 },
    useWords: { from: 'words', to: 'claude', style: 'control', step: 2 },
    commit: { from: 'claude', to: 'branch', label: 'commits', step: 3 },
    build: { from: 'branch', to: 'preview', step: 4 },
    see: { from: 'preview', to: 'look', step: 5 },
    yes: { from: 'look', to: 'merge', label: 'yes', step: 6 },
    again: { from: 'look', to: 'claude', label: 'try\nagain' },
  },
  layouts: {
    wide: {
      w: 1030,
      h: 656,
      zones: { skills: [626, 16, 384, 478] },
      blocks: {
        ask: [30, 60, 180, 86], rules: [30, 236, 180, 70], brief: [30, 402, 180, 70],
        claude: [330, 44, 180, 436],
        taste: [650, 44, 336, 112], motion: [650, 170, 336, 134], checking: [650, 318, 336, 62], words: [650, 394, 336, 86],
        branch: [300, 560, 150, 70], preview: [520, 553, 150, 84], look: [740, 560, 90, 70], merge: [900, 553, 110, 84],
      },
      wires: {
        asks: { out: 'r', in: wide('l', 103) },
        house: { out: 'r', in: wide('l', 271) },
        design: { out: 'r', in: wide('l', 437), labelAt: [270, 423] },
        useTaste: { out: 'l', in: wide('r', 100) },
        useMotion: { out: 'l', in: wide('r', 237) },
        useCheck: { out: 'l', in: wide('r', 349) },
        useWords: { out: 'l', in: wide('r', 437) },
        commit: { out: ['b', 0.25], in: 't', labelAt: [375, 530] },
        build: { out: 'r', in: 'l' },
        see: { out: 'r', in: 'l' },
        yes: { out: 'r', in: 'l', labelAt: [865, 580] },
        again: { out: 't', in: ['b', 0.75], via: [[785, 532], [465, 532]], labelAt: [625, 532] },
      },
    },
    tall: {
      w: 380,
      h: 1056,
      zones: { skills: [128, 284, 248, 456] },
      blocks: {
        ask: [148, 14, 226, 80], rules: [148, 112, 226, 68], brief: [148, 198, 226, 70],
        claude: [8, 14, 92, 718],
        taste: [138, 310, 232, 104], motion: [138, 428, 232, 138], checking: [138, 580, 232, 58], words: [138, 652, 232, 76],
        branch: [110, 784, 160, 60], preview: [110, 870, 160, 70], look: [148, 966, 84, 66], merge: [268, 961, 104, 76],
      },
      wires: {
        asks: { out: 'l', in: tall(54) },
        house: { out: 'l', in: tall(146) },
        design: { out: 'l', in: tall(233), labelAt: [127.5, 219] },
        useTaste: { out: 'l', in: tall(362) },
        useMotion: { out: 'l', in: tall(497) },
        useCheck: { out: 'l', in: tall(609) },
        useWords: { out: 'l', in: tall(690) },
        commit: { out: ['b', 0.75], in: 'l', via: [[77, 814]], labelAt: [86, 764, 'start'] },
        build: { out: 'b', in: 't' },
        see: { out: 'b', in: 't' },
        yes: { out: 'r', in: 'l', labelAt: [249, 982] },
        again: { out: 'l', in: ['b', 0.25], via: [[31, 999]], labelAt: [12, 900, 'start'] },
      },
    },
  },
};
