/* A QR code, drawn: the live link for a second phone to scan with its Camera (src/screens/Share.js). The code is made
   by qrcode-generator (plain JavaScript, so every build has it), at the medium level of error correction, which
   leaves room for a phone held at an angle on a bright court, and drawn black on white with the quiet margin of four
   squares round it that a reader needs, the dark squares of each row run together into one path. */
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';

const QUIET = 4;

// The squares of a code for `text`: { n, dark(row, col) }; null where it can't be made.
export function qrSquares(text) {
  try {
    const q = qrcode(0, 'M');
    q.addData(String(text), 'Byte');
    q.make();
    const n = q.getModuleCount();
    return { n, dark: (r, c) => q.isDark(r, c) };
  } catch (e) {
    return null;
  }
}

// The dark squares as one path, in squares, the quiet margin included: a run of dark squares in a row is one rectangle.
export function qrPath(code) {
  let d = '';
  for (let r = 0; r < code.n; r++) {
    let c = 0;
    while (c < code.n) {
      if (!code.dark(r, c)) { c++; continue; }
      let end = c;
      while (end < code.n && code.dark(r, end)) end++;
      d += `M${c + QUIET} ${r + QUIET}h${end - c}v1h${c - end}z`;
      c = end;
    }
  }
  return d;
}

export function QrCode({ text, size, label }) {
  const code = useMemo(() => qrSquares(text), [text]);
  const d = useMemo(() => (code ? qrPath(code) : ''), [code]);
  if (!code) return null;
  const side = code.n + 2 * QUIET;
  return (
    <View style={{ width: size, height: size }} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size} viewBox={`0 0 ${side} ${side}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Rect x={0} y={0} width={side} height={side} fill="#FFFFFF" />
        <Path d={d} fill="#000000" />
      </Svg>
    </View>
  );
}
