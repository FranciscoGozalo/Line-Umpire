/* Where the photograph of the umpire's chair lies on the app's first screen (src/screens/Welcome.js), and who that screen is for. Plain arithmetic, tested
   (test/welcome.test.mjs). */

// of the photograph, 1290 by 2293: where the chair stands in it
export const CHAIR = { ratio: 1290 / 2293, top: 0.335, foot: 0.785, middle: 0.675 };
const between = (least, x, most) => Math.min(Math.max(x, least), most);

/* shape: the screen's (src/ui/shape.js). words: how tall what stands at its foot is. Answers { left, top, width, height } of the photograph, which covers
   its part of the screen, and upright where the shade over it begins and is whole (shade, solid). The chair's feet are where the words begin, unless its
   back would then be off the top of the screen. */
export function chairOn({ w, h, mid, side, inset }, words) {
  if (side) {
    const width = Math.max(mid, h * CHAIR.ratio);
    const height = width / CHAIR.ratio;
    return { width, height, left: between(mid - width, mid * 0.5 - width * CHAIR.middle, 0), top: between(h - height, h * 0.53 - height * ((CHAIR.top + CHAIR.foot) / 2), 0) };
  }
  const open = Math.max(h * 0.3, h - words); // what the words leave
  const width = Math.max(w, (open / CHAIR.foot) * CHAIR.ratio);
  const height = width / CHAIR.ratio;
  const top = Math.min(0, Math.max(open - height * CHAIR.foot, inset.top + 14 - height * CHAIR.top));
  // from where the words begin, however large they are: at the largest text sizes they stand over the chair too
  const solid = Math.min(Math.max(0, h - words) + 26, top + height); // and never past the photograph's own foot
  return { width, height, left: between(w - width, w * 0.6 - width * CHAIR.middle, 0), top, solid, shade: solid - 150 };
}

/* Whether the app opens on it: nobody is signed in, and it has not been answered with Not Now; but never over a match being played. */
export const asksFor = ({ signedIn, welcomed }, playing) => !signedIn && !welcomed && !playing;
