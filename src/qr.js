/* An address as a code to scan, wherever one is drawn: on the match's link (screens/Link.js) and on its report's cover (core/report.js). */
import qrcode from 'qrcode-generator';

// { n: how many squares it has a side, d: its dark squares as a path, a row's run at a time so no seam shows between two of them }
export function codeOf(address) {
  const code = qrcode(0, 'M');
  code.addData(address);
  code.make();
  const n = code.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!code.isDark(y, x)) continue;
      let run = 1;
      while (x + run < n && code.isDark(y, x + run)) run++;
      d += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  }
  return { n, d };
}
