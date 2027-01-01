/* Where the photograph of the umpire's chair lies on the app's first screen (src/screens/Welcome.js), and who that screen is for. Plain arithmetic, tested
   (test/welcome.test.mjs). */

/* The chair, photographed twice (Francisco's, 1 January 2027), so that it covers a whole screen, sharp to every edge: with plain court under it, for a
   screen held upright, whose panel is at its foot; and with the court going on to its right, for one on its side, whose panel is there. Of each: its
   shape, and where the chair stands in it. */
export const CHAIR = {
  tall: { ratio: 1449 / 2576, top: 0.336, foot: 0.53, middle: 0.607 },
  wide: { ratio: 2576 / 1449, top: 0.158, foot: 0.934, middle: 0.245 },
};
const MOST = 1.6; // how much taller than an upright screen the photograph may be, for the chair to stand clear of the panel
const between = (least, x, most) => Math.min(Math.max(x, least), most);

/* shape: the screen's (src/ui/shape.js). words: how much of its foot the panel takes, the margin under it too. Answers { left, top, width, height } of the
   photograph, which covers the whole screen. Upright, the chair stands clear of the panel, unless its back would then be off the top; on its side, it is
   in the half the panel leaves, its back on the screen whatever its feet are. */
export function chairOn({ w, h, mid, side, inset }, words) {
  const of = side ? CHAIR.wide : CHAIR.tall;
  const room = side ? h : between(h, (words + 12) / (1 - of.foot), h * MOST); // as much court under the chair as the panel lies on
  const width = Math.max(w, room * of.ratio);
  const height = width / of.ratio;
  const back = height * of.top;
  const left = between(w - width, (side ? mid * 0.5 : w * 0.6) - width * of.middle, 0);
  const stands = side ? h * 0.53 - height * ((of.top + of.foot) / 2) : h - words - 12 - height * of.foot;
  return { width, height, left, top: between(h - height, Math.max(stands, (side ? 22 : inset.top + 14) - back), 0) };
}

/* Whether the app opens on it: nobody is signed in, and it has not been answered with Not Now; but never over a match being played. */
export const asksFor = ({ signedIn, welcomed }, playing) => !signedIn && !welcomed && !playing;
