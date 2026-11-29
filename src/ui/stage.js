/* Where a camera step's picture and its words go, at whatever shape the screen has. Plain arithmetic, nothing of
   React in it, so it is tested (test/stage.test.mjs).

   The picture is the camera's whole frame, never cropped, at the camera's own shape, and it runs to the screen's own
   edges, under the system's areas (the Dynamic Island, the Duo's pill), as Apple's Camera does. Only the app's own
   words and controls keep inside the safe areas. Two arrangements, and the one that leaves the picture larger is
   taken:

   - under: the picture across the screen from its top edge, and the step's words and buttons in a slim bar under
     it, 16 points in from the screen's sides and clear of the bottom safe area (an iPhone Duo closed, on its side);
   - beside: the picture from one screen edge, as large as it can be next to a panel that stays inside the safe
     area on the other side and is no wider than it needs (an iPhone on its side).

   The bar runs under the side the system's pill is on: the pill is beside the picture, far above it. */

// the bar: how far it keeps from the screen's sides, and how tall it is
const SIDE = 16;
// the least a bar can be: a 44-point button, a title under its caption, two lines of guidance
export const BAR_SLIM = 48;
// what it gets where the picture can't run the full width anyway
const BAR = 64;
// from here it holds three lines of guidance, and each of Calling's controls has its name under it
export const BAR_ROOMY = 63;
// from here it is no longer a bar: the words and their buttons are laid out as in a panel
const BAR_MOST = 128;
// the bar's words, guidance and buttons need this much width to share one row; narrower, they stack
const ROW = 600;
const STACK = 168;
const STACK_MOST = 300;
const ROOMY_ROW = 142;
// the panel beside the picture
const PANEL = 200;
const PANEL_MOST = 300;
const GAP = 14;
// what floats over the picture keeps this far inside its edge and the safe area's, and never nearer the screen's
// own edge than 12
const FLOAT = 8;
const FLOAT_EDGE = 12;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* aspect is the picture's width over its height. Returns:
     stage  the picture's box
     panel  the box of the words and buttons
     side   true when the panel is beside the picture
     bar    true when the panel is the slim bar under it (one row)
     over   how far inside the picture's box, from each of its edges, the things that float over it start: inside
            the safe areas, so nothing of ours sits under the system's pill */
export function stageFor(w, h, inset, aspect = 16 / 9) {
  const fit = (bw, bh) => { const pw = Math.max(0, Math.min(bw, bh * aspect)); return { w: pw, h: pw / aspect }; };
  const foot = inset.bottom > 0 ? inset.bottom : 12;
  const over = (stage) => {
    const left = Math.max(stage.x + FLOAT, inset.left + FLOAT, FLOAT_EDGE);
    const top = Math.max(stage.y + FLOAT, inset.top + FLOAT, FLOAT_EDGE);
    const right = Math.min(stage.x + stage.w - FLOAT, w - inset.right - FLOAT, w - FLOAT_EDGE);
    const bottom = Math.min(stage.y + stage.h - FLOAT, h - inset.bottom - FLOAT, h - FLOAT_EDGE);
    return { left: left - stage.x, top: top - stage.y, right: stage.x + stage.w - right, bottom: stage.y + stage.h - bottom };
  };

  // under: a bar may be as slim as it can be where that lets the picture run the full width
  const row = w - 2 * SIDE >= ROW;
  let need = row ? BAR_SLIM : STACK;
  let under = fit(w, h - foot - need);
  if (row && under.w < w) { need = BAR; under = fit(w, h - foot - need); }

  // beside: the panel on the side with the smaller safe area, the picture from the other edge of the screen
  const panelLeft = inset.left < inset.right;
  const edge = Math.max(Math.min(inset.left, inset.right), SIDE);
  const room = w - edge - PANEL - GAP;
  const beside = fit(room, h);

  if (beside.w * beside.h > under.w * under.h) {
    // spare width goes to the panel; it starts and ends level with the picture, inside the safe areas
    const pw = clamp(room + PANEL - beside.w, PANEL, PANEL_MOST);
    const stage = { x: panelLeft ? w - beside.w : 0, y: (h - beside.h) / 2, w: beside.w, h: beside.h };
    const top = Math.max(stage.y, inset.top > 0 ? inset.top + 4 : GAP);
    const bottom = Math.min(stage.y + stage.h, h - foot);
    return {
      side: true,
      bar: false,
      stage,
      panel: { x: panelLeft ? edge : w - edge - pw, y: top, w: pw, h: Math.max(0, bottom - top) },
      over: over(stage),
    };
  }

  // Height to spare goes first to the top safe area: the picture is no larger under the Dynamic Island than below
  // it, and below it nothing of it is hidden. Then to the words.
  const y = Math.min(inset.top, Math.max(0, h - foot - need - under.h));
  const left = Math.max(0, h - foot - y - under.h);
  const stage = { x: (w - under.w) / 2, y, w: under.w, h: under.h };
  const bar = row && left < BAR_MOST;
  // with room to spare the words get a gap under the picture; a bar starts where the picture ends
  const gap = bar ? 0 : clamp(left - need, 0, GAP);
  return {
    side: false,
    bar,
    stage,
    panel: { x: SIDE, y: y + under.h + gap, w: Math.max(0, w - 2 * SIDE), h: bar ? left : Math.min(left - gap, row ? ROOMY_ROW : STACK_MOST) },
    over: over(stage),
  };
}
