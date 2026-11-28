/* Between the camera's picture (pixels, never mirrored) and the screen (points). The picture is shown whole and
   centred (letterboxed), and the front camera's is mirrored like a selfie. */
export function makeMapping(viewW, viewH, imgW, imgH, mirrored) {
  const s = Math.min(viewW / imgW, viewH / imgH);
  const ox = (viewW - imgW * s) / 2;
  const oy = (viewH - imgH * s) / 2;
  return {
    s, ox, oy, imgW, imgH, mirrored,
    toView: (u, v) => ({ x: ox + (mirrored ? imgW - u : u) * s, y: oy + v * s }),
    toImage: (x, y) => {
      const u = (x - ox) / s;
      return { u: mirrored ? imgW - u : u, v: (y - oy) / s };
    },
  };
}
