/* The looks the app can be built in: the one shipped (release, The Tennis Broker's family) and three of Line Umpire's
   own for Francisco to choose from (30 November 2026: "The Tennis Broker was given as an inspiration/suggestion, I did
   not expect you to copy verbatim"). One is chosen as the app is exported: EXPO_PUBLIC_LOOK=a, b or c (release when
   unset), read once by ui/theme.js. Plain data, so a test or a tool can read it too.

   Each look is complete, light and dark:
   - brand: its two colours. The keys keep the shipped look's names, so the screens read them as before: green is the
     look's main colour (the page's main button, the chosen segment, a step done), lime its accent (the step you are
     on, the site's badge, the ground's first light), limeInk what is written on the accent.
   - light, dark: every colour a screen uses, by what it is for (ui/theme.js). The calls keep their meaning in every
     look: out and fault red, too close amber, in green (Hawk-Eye's own colours), on the page and over the camera.
   - court: the court drawn from above and close up (ui/plan.js, CallView.js), its ball's way in and on, and its dots.
   - feature: the hero card's plain colour (Increase Contrast) and what is written on it; lime is the figure that
     stands out (a score), in/out/close a verdict on it.
   - lit: the hero card lit from within (ui/feature.js): its fall from top to foot, a light in each top corner, its
     edge, and in light a shadow.
   - ground: the page's ground (ui/ground.js): its lights, and its motif drawn in line (strokes) and arc (the second,
     fainter family: arcs, a grid, a ball's strobe).
   - icon: the app's icon in the look's colours, as the site shows it (Site.js). The real icon is a native asset, so
     changing it needs a new build. */

const CALLS_LIGHT = { out: '#C8382B', danger: '#C8382B', dangerInk: '#AE2E22', dangerTint: 'rgba(200, 56, 43, 0.10)' };
const CALLS_DARK = { out: '#FF6B5E', in: '#4ADE80', close: '#FFC94D', warn: '#FFC94D', danger: '#C8382B', dangerInk: '#FF7A6E', dangerTint: 'rgba(255, 107, 94, 0.16)' };
// the tennis ball itself: optic yellow, in every look (it is the ball, not the brand)
const BALL = '#E1F23B';
const DOTS = { in: '#4ADE80', out: '#FF6B5E', close: '#FFC94D' };

const release = {
  id: 'release',
  name: 'Shipped',
  idea: 'The Tennis Broker’s family: deep green and lime on its calm ground, its wavy court lines.',
  brand: { green: '#2F6B4F', lime: '#D7F24A', limeInk: '#173404' },
  light: {
    bg: '#F7F7F3', card: '#FFFFFF', raised: '#EEF1E8', line: '#E2E7DB', edge: 'rgba(22, 35, 29, 0.10)',
    ink: '#16231D', dim: '#5B6E62', faint: '#9AA79F',
    green: '#2F6B4F', onGreen: '#FFFFFF', greenInk: '#2F6B4F', tint: 'rgba(47, 107, 79, 0.10)', lime: '#D7F24A', limeInk: '#173404',
    ...CALLS_LIGHT, in: '#2F6B4F', close: '#9A6A00', warn: '#9A6A00',
    glass: 'rgba(255, 255, 255, 0.74)', glassLine: 'rgba(255, 255, 255, 0.92)', glassSolid: '#FFFFFF',
    shadow: 'rgba(15, 21, 18, 0.14)', scrim: 'rgba(15, 21, 18, 0.32)',
    ball: '#D7F24A', ballEdge: 'rgba(23, 52, 4, 0.45)', stage: '#000000', cyan: '#64D2FF',
    good: '#2F6B4F', switchOn: '#2F6B4F', switchOff: '#DCE2D6', stepRing: '#C9D2C4', lift: 'rgba(47, 107, 79, 0.28)',
    hair: 'rgba(22, 35, 29, 0.14)', note: 'rgba(255, 255, 255, 0.96)',
  },
  dark: {
    bg: '#0F1512', card: '#18211C', raised: '#222D27', line: '#2A3731', edge: 'rgba(255, 255, 255, 0.12)',
    ink: '#E9EEE6', dim: '#A3B3A8', faint: '#66766C',
    green: '#2F6B4F', onGreen: '#FFFFFF', greenInk: '#8FD3AE', tint: 'rgba(143, 211, 174, 0.14)', lime: '#D7F24A', limeInk: '#173404',
    ...CALLS_DARK, in: '#D7F24A',
    glass: 'rgba(30, 40, 35, 0.74)', glassLine: 'rgba(255, 255, 255, 0.12)', glassSolid: '#222D27',
    shadow: 'rgba(0, 0, 0, 0.45)', scrim: 'rgba(0, 0, 0, 0.5)',
    ball: '#D7F24A', ballEdge: 'transparent', stage: '#000000', cyan: '#64D2FF',
    good: '#8FD3AE', switchOn: '#2F6B4F', switchOff: '#222D27', stepRing: '#3A4A42', lift: null,
    hair: 'rgba(255, 255, 255, 0.12)', note: 'rgba(34, 45, 39, 0.94)',
  },
  court: { run: '#1B4431', surface: '#24563E', paint: '#F4F6F1', way: '#D7F24A', dot: { in: '#D7F24A', out: '#FF6B5E', close: '#FFC94D' } },
  feature: {
    green: '#1F4D37', ink: '#FFFFFF', dim: 'rgba(255, 255, 255, 0.74)', caps: 'rgba(255, 255, 255, 0.78)',
    lime: '#D7F24A', limeTint: 'rgba(215, 242, 74, 0.16)', in: '#D7F24A', out: '#FF8A7D', close: '#FFD36B', rule: 'rgba(255, 255, 255, 0.22)',
  },
  lit: {
    light: {
      top: '#285E44', mid: '#1F4D37', foot: '#1A4130', left: ['#78C896', 0.08], right: ['#D7F24A', 0.12],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 0 0 1px rgba(255,255,255,0.05)',
      shadow: '0 18px 34px -20px rgba(23,58,42,0.6), 0 2px 8px rgba(23,58,42,0.10)',
    },
    dark: {
      top: '#25583F', mid: '#1D4835', foot: '#183C2C', left: ['#78C896', 0.07], right: ['#D7F24A', 0.10],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 0 1px rgba(143,211,174,0.10)', shadow: null,
    },
  },
  ground: {
    motif: 'waves',
    light: {
      lights: [
        { colour: '#5FB98A', opacity: 0.28, fx: 1, dx: -10, y: 120, r: 290 },
        { colour: '#D7F24A', opacity: 0.6, mid: 0.2, fx: 0, dx: 40, y: 10, r: 300 },
        { colour: '#EEFF9E', opacity: 0.5, fx: 0.64, dx: 0, y: 34, r: 120 },
      ],
      line: 'rgba(47,107,79,0.12)', arc: 'rgba(47,107,79,0.09)',
    },
    dark: {
      lights: [
        { colour: '#2F6B4F', opacity: 0.5, fx: 1, dx: -10, y: 120, r: 290 },
        { colour: '#D7F24A', opacity: 0.24, mid: 0.07, fx: 0, dx: 40, y: 10, r: 300 },
        { colour: '#EEFF9E', opacity: 0.1, fx: 0.64, dx: 0, y: 34, r: 120 },
      ],
      line: 'rgba(215,242,74,0.09)', arc: 'rgba(143,211,174,0.11)',
    },
  },
  icon: null,
};

/* A, Hard Court: the blue of a hard court with its white lines, the optic-yellow ball only where a ball is. The ground
   is the court as the phone sees it from the fence, its lines converging. */
const a = {
  id: 'a',
  name: 'Hard Court',
  idea: 'A hard court’s blue and its white lines; the ground is the court as the phone on the fence sees it.',
  brand: { green: '#1F5AAE', lime: '#9FD0FF', limeInk: '#0B2547' },
  light: {
    bg: '#F3F6FA', card: '#FFFFFF', raised: '#E8EEF5', line: '#DCE4EE', edge: 'rgba(16, 32, 56, 0.10)',
    ink: '#101A2B', dim: '#4B586A', faint: '#98A4B4',
    green: '#1F5AAE', onGreen: '#FFFFFF', greenInk: '#1F5AAE', tint: 'rgba(31, 90, 174, 0.10)', lime: '#9FD0FF', limeInk: '#0B2547',
    ...CALLS_LIGHT, in: '#177A4B', close: '#8F6300', warn: '#8F6300',
    glass: 'rgba(255, 255, 255, 0.74)', glassLine: 'rgba(255, 255, 255, 0.92)', glassSolid: '#FFFFFF',
    shadow: 'rgba(12, 24, 44, 0.14)', scrim: 'rgba(10, 16, 26, 0.32)',
    ball: BALL, ballEdge: 'rgba(40, 52, 4, 0.45)', stage: '#000000', cyan: '#64D2FF',
    good: '#177A4B', switchOn: '#1F5AAE', switchOff: '#D9E1EB', stepRing: '#C4CFDC', lift: 'rgba(31, 90, 174, 0.30)',
    hair: 'rgba(16, 32, 56, 0.14)', note: 'rgba(255, 255, 255, 0.96)',
  },
  dark: {
    bg: '#0A0F18', card: '#141B27', raised: '#1D2636', line: '#263145', edge: 'rgba(255, 255, 255, 0.12)',
    ink: '#E8EEF6', dim: '#9DABBE', faint: '#5F6C80',
    green: '#2A65C4', onGreen: '#FFFFFF', greenInk: '#8DBBFF', tint: 'rgba(141, 187, 255, 0.14)', lime: '#9FD0FF', limeInk: '#0B2547',
    ...CALLS_DARK,
    glass: 'rgba(26, 36, 52, 0.74)', glassLine: 'rgba(255, 255, 255, 0.12)', glassSolid: '#1D2636',
    shadow: 'rgba(0, 0, 0, 0.45)', scrim: 'rgba(0, 0, 0, 0.5)',
    ball: BALL, ballEdge: 'transparent', stage: '#000000', cyan: '#64D2FF',
    good: '#4ADE80', switchOn: '#2A65C4', switchOff: '#1D2636', stepRing: '#33405A', lift: null,
    hair: 'rgba(255, 255, 255, 0.12)', note: 'rgba(26, 36, 52, 0.94)',
  },
  // red and blue are near in lightness, so out is a lighter red here, with the dots' dark edge
  court: { run: '#163764', surface: '#1F4A85', paint: '#F4F7FB', way: BALL, dot: { in: '#4ADE80', out: '#FF7A6E', close: '#FFC94D' } },
  feature: {
    green: '#1A4A8C', ink: '#FFFFFF', dim: 'rgba(255, 255, 255, 0.78)', caps: 'rgba(255, 255, 255, 0.80)',
    lime: '#B3DAFF', limeTint: 'rgba(179, 218, 255, 0.16)', in: '#6EE7A0', out: '#FF9A8F', close: '#FFD36B', rule: 'rgba(255, 255, 255, 0.24)',
  },
  lit: {
    light: {
      top: '#1E56A2', mid: '#1A4A8C', foot: '#153D74', left: ['#7FB8FF', 0.08], right: ['#CFE8FF', 0.12],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 0 0 1px rgba(255,255,255,0.05)',
      shadow: '0 18px 34px -20px rgba(16,52,110,0.62), 0 2px 8px rgba(16,52,110,0.10)',
    },
    dark: {
      top: '#22579F', mid: '#1C4986', foot: '#173C70', left: ['#7FB8FF', 0.08], right: ['#CFE8FF', 0.10],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 0 1px rgba(141,187,255,0.12)', shadow: null,
    },
  },
  ground: {
    motif: 'fence',
    light: {
      lights: [
        { colour: '#1F5AAE', opacity: 0.09, fx: 1, dx: -10, y: 110, r: 290 },
        { colour: '#7DBBFF', opacity: 0.42, mid: 0.14, fx: 0, dx: 30, y: 0, r: 320 },
        { colour: '#FFFFFF', opacity: 0.6, fx: 0.6, dx: 0, y: 30, r: 140 },
      ],
      line: 'rgba(31,90,174,0.17)', arc: 'rgba(31,90,174,0.08)',
    },
    dark: {
      lights: [
        { colour: '#4A8FE8', opacity: 0.16, fx: 1, dx: -10, y: 110, r: 290 },
        { colour: '#2A65C4', opacity: 0.34, mid: 0.09, fx: 0, dx: 30, y: 0, r: 320 },
        { colour: '#9FD0FF', opacity: 0.08, fx: 0.6, dx: 0, y: 30, r: 140 },
      ],
      line: 'rgba(159,208,255,0.14)', arc: 'rgba(159,208,255,0.07)',
    },
  },
  icon: { from: '#2C6DC8', to: '#184A90', chair: '#FFFFFF', mark: 'ball', accent: BALL },
};

/* B, Instrument: graphite and paper, as a measuring instrument is, with one signal colour (a cyan) for what can be
   touched and what was measured. The ground is a fine scale and its grid; figures in tabular numbers. */
const b = {
  id: 'b',
  name: 'Instrument',
  idea: 'Graphite and paper with one signal cyan, like a measuring instrument; the ground is a fine scale and grid.',
  brand: { green: '#1B1C1F', lime: '#3FD0EE', limeInk: '#03262E' },
  light: {
    bg: '#F4F4F1', card: '#FFFFFF', raised: '#EBEBE7', line: '#E0E0DB', edge: 'rgba(20, 21, 24, 0.10)',
    ink: '#141518', dim: '#5E6064', faint: '#A2A3A6',
    green: '#1B1C1F', onGreen: '#FFFFFF', greenInk: '#066F94', tint: 'rgba(6, 111, 148, 0.09)', lime: '#3FD0EE', limeInk: '#03262E',
    ...CALLS_LIGHT, in: '#177A4B', close: '#8F6300', warn: '#8F6300',
    glass: 'rgba(255, 255, 255, 0.74)', glassLine: 'rgba(255, 255, 255, 0.92)', glassSolid: '#FFFFFF',
    shadow: 'rgba(12, 13, 14, 0.14)', scrim: 'rgba(12, 13, 14, 0.32)',
    ball: BALL, ballEdge: 'rgba(40, 52, 4, 0.45)', stage: '#000000', cyan: '#64D2FF',
    good: '#177A4B', switchOn: '#13A3C9', switchOff: '#DADAD5', stepRing: '#C9C9C4', lift: 'rgba(12, 13, 14, 0.26)',
    hair: 'rgba(20, 21, 24, 0.14)', note: 'rgba(255, 255, 255, 0.96)',
  },
  dark: {
    bg: '#0B0C0D', card: '#17181A', raised: '#222326', line: '#2C2D31', edge: 'rgba(255, 255, 255, 0.12)',
    ink: '#EDEDEA', dim: '#A3A4A7', faint: '#6A6B70',
    // the main button is paper on the dark, as Apple's Camera draws its own
    green: '#EDEDEA', onGreen: '#111214', greenInk: '#5DD9F2', tint: 'rgba(93, 217, 242, 0.13)', lime: '#3FD0EE', limeInk: '#03262E',
    ...CALLS_DARK,
    glass: 'rgba(32, 33, 36, 0.74)', glassLine: 'rgba(255, 255, 255, 0.12)', glassSolid: '#222326',
    shadow: 'rgba(0, 0, 0, 0.45)', scrim: 'rgba(0, 0, 0, 0.5)',
    // the server's ball sits on the paper button over the camera, so it keeps its edge
    ball: BALL, ballEdge: 'rgba(40, 52, 4, 0.55)', stage: '#000000', cyan: '#64D2FF',
    good: '#4ADE80', switchOn: '#13A3C9', switchOff: '#222326', stepRing: '#3A3B40', lift: null,
    hair: 'rgba(255, 255, 255, 0.12)', note: 'rgba(32, 33, 36, 0.94)',
  },
  court: { run: '#1A1B1E', surface: '#27292D', paint: '#E9E9E6', way: '#3FD0EE', dot: DOTS },
  feature: {
    green: '#1F2124', ink: '#FFFFFF', dim: 'rgba(255, 255, 255, 0.74)', caps: 'rgba(255, 255, 255, 0.72)',
    lime: '#5DD9F2', limeTint: 'rgba(93, 217, 242, 0.16)', in: '#4ADE80', out: '#FF8A7D', close: '#FFD36B', rule: 'rgba(255, 255, 255, 0.18)',
  },
  lit: {
    light: {
      top: '#2E3035', mid: '#1F2124', foot: '#17181A', left: ['#FFFFFF', 0.05], right: ['#3FD0EE', 0.11],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.13), inset 0 0 0 1px rgba(255,255,255,0.05)',
      shadow: '0 18px 34px -20px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.10)',
    },
    dark: {
      top: '#2C2E33', mid: '#222428', foot: '#1B1C1F', left: ['#FFFFFF', 0.04], right: ['#3FD0EE', 0.09],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 0 1px rgba(255,255,255,0.07)', shadow: null,
    },
  },
  ground: {
    motif: 'scale',
    light: {
      lights: [
        { colour: '#3FD0EE', opacity: 0.22, mid: 0.06, fx: 1, dx: -20, y: 0, r: 320 },
        { colour: '#FFFFFF', opacity: 0.7, fx: 0.3, dx: 0, y: 20, r: 220 },
      ],
      line: 'rgba(20,21,24,0.20)', arc: 'rgba(20,21,24,0.05)',
    },
    dark: {
      lights: [
        { colour: '#3FD0EE', opacity: 0.12, mid: 0.03, fx: 1, dx: -20, y: 0, r: 320 },
        { colour: '#FFFFFF', opacity: 0.04, fx: 0.3, dx: 0, y: 20, r: 220 },
      ],
      line: 'rgba(255,255,255,0.17)', arc: 'rgba(255,255,255,0.045)',
    },
  },
  icon: { from: '#2C2E33', to: '#131416', chair: '#F2F2EE', mark: 'line', accent: '#3FD0EE' },
};

/* C, Centre Court: the deep purple and ivory of the grass-court championships (without their green), an umpire's
   colours, with a soft lilac. The ground is a ball's flight: arcs, the ball strobed along them, its mark at the bounce. */
const c = {
  id: 'c',
  name: 'Centre Court',
  idea: 'Championship purple and ivory, an umpire’s colours; the ground is a ball’s flight, strobed, and its mark.',
  brand: { green: '#5A2A82', lime: '#CDB4FF', limeInk: '#2A0F40' },
  light: {
    bg: '#F7F4EF', card: '#FFFFFF', raised: '#EFEAF0', line: '#E6DFE6', edge: 'rgba(36, 18, 48, 0.10)',
    ink: '#1D1424', dim: '#584D5F', faint: '#A79DAB',
    green: '#5A2A82', onGreen: '#FFFFFF', greenInk: '#5A2A82', tint: 'rgba(90, 42, 130, 0.09)', lime: '#CDB4FF', limeInk: '#2A0F40',
    ...CALLS_LIGHT, in: '#177A4B', close: '#8F6300', warn: '#8F6300',
    glass: 'rgba(255, 255, 255, 0.74)', glassLine: 'rgba(255, 255, 255, 0.92)', glassSolid: '#FFFFFF',
    shadow: 'rgba(30, 14, 40, 0.14)', scrim: 'rgba(20, 10, 26, 0.32)',
    ball: BALL, ballEdge: 'rgba(40, 52, 4, 0.45)', stage: '#000000', cyan: '#64D2FF',
    good: '#177A4B', switchOn: '#5A2A82', switchOff: '#E1DAE2', stepRing: '#D2C8D4', lift: 'rgba(90, 42, 130, 0.30)',
    hair: 'rgba(36, 18, 48, 0.14)', note: 'rgba(255, 255, 255, 0.96)',
  },
  dark: {
    bg: '#100B14', card: '#1B1421', raised: '#261D2D', line: '#30263A', edge: 'rgba(255, 255, 255, 0.12)',
    ink: '#EFE9F2', dim: '#AFA3B8', faint: '#74687C',
    green: '#7340A3', onGreen: '#FFFFFF', greenInk: '#CDB0FF', tint: 'rgba(205, 176, 255, 0.14)', lime: '#CDB4FF', limeInk: '#2A0F40',
    ...CALLS_DARK,
    glass: 'rgba(38, 29, 46, 0.74)', glassLine: 'rgba(255, 255, 255, 0.12)', glassSolid: '#261D2D',
    shadow: 'rgba(0, 0, 0, 0.45)', scrim: 'rgba(0, 0, 0, 0.5)',
    ball: BALL, ballEdge: 'transparent', stage: '#000000', cyan: '#64D2FF',
    good: '#4ADE80', switchOn: '#7340A3', switchOff: '#261D2D', stepRing: '#3D3046', lift: null,
    hair: 'rgba(255, 255, 255, 0.12)', note: 'rgba(38, 29, 46, 0.94)',
  },
  court: { run: '#2E1942', surface: '#45285F', paint: '#F6F0F8', way: '#CDB4FF', dot: DOTS },
  feature: {
    green: '#4C2370', ink: '#FFFFFF', dim: 'rgba(255, 255, 255, 0.76)', caps: 'rgba(255, 255, 255, 0.78)',
    lime: '#D8C2FF', limeTint: 'rgba(216, 194, 255, 0.16)', in: '#7BE3A4', out: '#FF8A7D', close: '#FFD36B', rule: 'rgba(255, 255, 255, 0.22)',
  },
  lit: {
    light: {
      top: '#5E2D88', mid: '#4C2370', foot: '#3E1C5C', left: ['#F3E6CF', 0.07], right: ['#CDB4FF', 0.16],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.15), inset 0 0 0 1px rgba(255,255,255,0.05)',
      shadow: '0 18px 34px -20px rgba(60,20,90,0.6), 0 2px 8px rgba(60,20,90,0.10)',
    },
    dark: {
      top: '#562A7C', mid: '#45206A', foot: '#391B57', left: ['#F3E6CF', 0.06], right: ['#CDB4FF', 0.12],
      edge: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 0 1px rgba(205,180,255,0.12)', shadow: null,
    },
  },
  ground: {
    motif: 'flight',
    light: {
      lights: [
        { colour: '#5A2A82', opacity: 0.08, fx: 1, dx: -10, y: 110, r: 290 },
        { colour: '#CDB4FF', opacity: 0.5, mid: 0.16, fx: 0, dx: 30, y: 0, r: 310 },
        { colour: '#FFF6E6', opacity: 0.6, fx: 0.62, dx: 0, y: 30, r: 130 },
      ],
      line: 'rgba(90,42,130,0.10)', arc: 'rgba(90,42,130,0.13)',
    },
    dark: {
      lights: [
        { colour: '#A06CD5', opacity: 0.13, fx: 1, dx: -10, y: 110, r: 290 },
        { colour: '#7340A3', opacity: 0.34, mid: 0.09, fx: 0, dx: 30, y: 0, r: 310 },
        { colour: '#CDB4FF', opacity: 0.07, fx: 0.62, dx: 0, y: 30, r: 130 },
      ],
      line: 'rgba(205,180,255,0.10)', arc: 'rgba(205,180,255,0.15)',
    },
  },
  icon: { from: '#66328F', to: '#3F1D5A', chair: '#F6EFE3', mark: 'flight', accent: '#CDB4FF' },
};

export const LOOKS = { release, a, b, c };

// the look asked for (EXPO_PUBLIC_LOOK, as the export is made), else the shipped one
export function lookFor(asked) {
  const id = String(asked || '').trim().toLowerCase();
  return LOOKS[id] || release;
}
