/* Where the photograph of the umpire's chair lies on the app's first screen (src/screens/Welcome.js), and who that screen is for. Plain arithmetic, tested
   (test/welcome.test.mjs). */

/* The one photograph, carried on past its own edges so that it covers a whole screen, sharp to every one of them: the court on down, for a screen held
   upright, whose words are at its foot; the net and the trees on to the side, for one on its side, whose words are beside the chair. Of each: its shape,
   and where the chair stands in it. */
export const CHAIR = {
  tall: { ratio: 1290 / 3253, top: 0.236, foot: 0.553, middle: 0.675 },
  wide: { ratio: 1890 / 2293, top: 0.335, foot: 0.785, middle: 0.222 },
};
const between = (least, x, most) => Math.min(Math.max(x, least), most);

/* shape: the screen's (src/ui/shape.js). words: how much of its foot the panel takes, the margin under it too. Answers { left, top, width, height } of the
   photograph, which covers the whole screen. Upright, the chair stands clear of the panel, unless its back would then be off the top; on its side, it is
   in the half the panel leaves, its back on the screen whatever its feet are. */
export function chairOn({ w, h, mid, side, inset }, words) {
  const of = side ? CHAIR.wide : CHAIR.tall;
  const width = Math.max(w, h * of.ratio);
  const height = width / of.ratio;
  const back = height * of.top;
  const left = between(w - width, (side ? mid * 0.5 : w * 0.6) - width * of.middle, 0);
  const stands = side ? h * 0.53 - height * ((of.top + of.foot) / 2) : h - words - 12 - height * of.foot;
  return { width, height, left, top: between(h - height, Math.max(stands, (side ? 22 : inset.top + 14) - back), 0) };
}

/* Whether the app opens on it: nobody is signed in, and it has not been answered with Not Now; but never over a match being played. */
export const asksFor = ({ signedIn, welcomed }, playing) => !signedIn && !welcomed && !playing;
