/* The ground every page lies on: plain, and over it a wash of light that falls from the top and a fainter one that rises from the
   foot, both drifting (core/wash.js), and the fine lines of a ball's seam, sweeping across the top and echoed at the foot
   (core/ground.js).

     Wash    the light, once behind everything a surface shows: the app's pages, a sheet's, whatever covers them whole (App.js). It
             is three pictures, each longer than the screen, slid along by iPhone itself; nothing is drawn again as they move.
     Ground  a page's own fine lines.
     Fade    the ground itself drawn over a page's top or foot, for what scrolls under the glass there to go away rather than run
             into it. Its light is the wash's own, and drifts with it.

   The light moves the same wherever it is drawn: one clock for each picture, the app's own (useGroundPace). Calm; livelier while a
   match is on; still with Reduce Motion, and in a photograph. With Increase Contrast there is none. */
import React, { memo, useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Mask, Path, Rect, Stop } from 'react-native-svg';
import { boxOf, echoOf, groundLines, linePath } from '../core/ground';
import { LIVELY, LONG, LOOKS, PARTS, PERIOD, coloursAlong, footFall, topFall } from '../core/wash';
import { previewGround, previewScreen } from '../preview';
import { useColours, useReduceMotion } from './theme';

const hidden = { pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
// in a browser every drawing shares one document
const useName = () => useId().replace(/[^A-Za-z0-9]/g, '');
const NATIVE = Platform.OS !== 'web';
const NAMES = Object.keys(PARTS);
const PICTURES = {
  light: { top: require('../../assets/ground/top-light.png'), patches: require('../../assets/ground/patches-light.png'), foot: require('../../assets/ground/foot-light.png') },
  dark: { top: require('../../assets/ground/top-dark.png'), patches: require('../../assets/ground/patches-dark.png'), foot: require('../../assets/ground/foot-dark.png') },
};
// the scoreboard's ground is quieter: two scores as large as they go, and nothing else
const QUIET = 0.6;

/* How far along each picture is, of its PERIOD: 0 to 1 and round again. */
const along = Object.fromEntries(NAMES.map((n) => [n, new Animated.Value(PARTS[n].rest)]));
let pace = null; // 'calm', 'lively', or null for still
const going = {}; // which pictures are moving now
// one turn of a picture, from wherever it is to its end, and then another: a picture is the same at its end as at its start
function turn(n, to, from) {
  const v = along[n];
  const whole = (PARTS[n].seconds * 1000) / (to === 'lively' ? LIVELY : 1);
  going[n] = true;
  Animated.timing(v, { toValue: 1, duration: Math.max(1, whole * (1 - from)), easing: Easing.linear, isInteraction: false, useNativeDriver: NATIVE }).start(({ finished }) => {
    if (pace !== to) return; // another pace has it now
    // React Native stops whatever moves a value once nothing on the screen is moved by it (as when light gives way to dark and every
    // picture is replaced), and says so here: wake() sets it going again
    if (!finished) { going[n] = false; return; }
    v.setValue(0);
    turn(n, to, 0);
  });
}
function start(n) {
  const to = pace;
  const v = along[n];
  v.stopAnimation((at) => {
    if (pace !== to) return;
    if (!to) { going[n] = false; v.setValue(PARTS[n].rest); return; }
    turn(n, to, at);
  });
}
/* Sets the light moving: 'calm', 'lively', or null for still, which is each picture where it rests. From wherever each picture is. */
export function drift(to) {
  if (to === pace) return;
  pace = to;
  for (const n of NAMES) start(n);
}
/* Whatever shows the light says so as it appears: a picture that was stopped for want of anything to show it goes on again. */
function wake() {
  if (pace) for (const n of NAMES) if (!going[n]) start(n);
}
/* The app's own say in it, once: lively while a match is on. A photograph is of the light at rest, unless it asks. */
export function useGroundPace(lively) {
  const reduce = useReduceMotion();
  const to = previewScreen && !previewGround ? null : reduce ? null : (previewGround || (lively ? 'lively' : 'calm'));
  useEffect(() => { drift(to === 'calm' || to === 'lively' ? to : null); }, [to]);
}
// where a picture lies for how far along it is, on a screen w wide: its start at the screen's left edge, then a PERIOD further
const slides = new Map();
function slideOf(part, w) {
  const key = `${part} ${w}`;
  if (!slides.has(key)) {
    const far = -PERIOD * w;
    slides.set(key, along[part].interpolate({ inputRange: [0, 1], outputRange: PARTS[part].left ? [0, far] : [far, 0] }));
    if (slides.size > 24) slides.delete(slides.keys().next().value);
  }
  return slides.get(key);
}
// where a picture lies down a screen h high: [top, height], in whole points, the foot's to the very foot
const liesOn = (part, h) => { const top = Math.round(PARTS[part].top * h); return [top, part === 'foot' ? h - top : Math.ceil(PARTS[part].tall * h)]; };

/* A look's pictures are read as the app opens. Until they have been there is the plain ground, and the light then comes up over half
   a second rather than all at once; from then on it is there with whatever shows it. */
const read = { light: false, dark: false };
const Lights = memo(function Lights({ look, w, h }) {
  const [up] = useState(() => new Animated.Value(read[look] || previewScreen ? 1 : 0));
  const here = useRef(0);
  const risen = useRef(false);
  const rise = () => {
    if (risen.current) return;
    risen.current = true;
    read[look] = true;
    Animated.timing(up, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), isInteraction: false, useNativeDriver: NATIVE }).start();
  };
  const one = () => { here.current += 1; if (here.current >= NAMES.length) rise(); };
  // a picture that can't be read holds nothing up
  useEffect(() => { const late = setTimeout(rise, 1500); return () => clearTimeout(late); }, []);
  useEffect(() => { wake(); }, []);
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity: up }}>
      {NAMES.map((n) => {
        const [top, tall] = liesOn(n, h);
        return (
          <Animated.View key={n} style={{ position: 'absolute', left: 0, top, width: LONG * w, height: tall, transform: [{ translateX: slideOf(n, w) }] }}>
            <Image source={PICTURES[look][n]} style={{ width: LONG * w, height: tall }} resizeMode="stretch" fadeDuration={0} accessible={false} onLoad={one} onError={one} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
});

export const Wash = memo(function Wash({ w, h, quiet }) {
  const C = useColours();
  if (C.plain || !(w > 0 && h > 0)) return null;
  const look = C.dark ? 'dark' : 'light';
  return (
    <View {...hidden} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden', opacity: quiet ? QUIET : 1 }}>
      <Lights key={look} look={look} w={w} h={h} />
    </View>
  );
});

/* The lines for a screen, worked out once for each size: [{ d, strength, box }], the top's and then the echo's. */
const worked = new Map();
function linesOn(w, h) {
  const key = `${w}x${h}`;
  if (!worked.has(key)) {
    const top = groundLines(w, h);
    worked.set(key, [...top, ...echoOf(top, w, h)].map((l) => ({ d: linePath(l.points), strength: l.strength, box: boxOf(l.points) })));
    if (worked.size > 12) worked.delete(worked.keys().next().value);
  }
  return worked.get(key);
}
const WIDE = 0.8; // a line's width, in points
/* within: [left, top, right, bottom] of the screen, where only part of the ground is drawn. */
function Lines({ w, h, within }) {
  const C = useColours();
  if (C.plain || !C.lines) return null;
  const [colour, strength] = C.lines;
  return linesOn(w, h).map((l, i) => (within && (l.box[2] < within[0] || l.box[0] > within[2] || l.box[3] < within[1] || l.box[1] > within[3]) ? null
    : <Path key={i} d={l.d} stroke={colour} strokeOpacity={strength * l.strength} strokeWidth={WIDE} fill="none" />));
}

export const Ground = memo(function Ground({ w, h, quiet }) {
  if (!(w > 0 && h > 0)) return null;
  return (
    <View {...hidden} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity: quiet ? QUIET : 1 }}>
      <Svg width={w} height={h}><Lines w={w} h={h} /></Svg>
    </View>
  );
});

// a Fade's light is drawn this many times smaller than it is shown: it is all soft, and a picture five screens long is large
const SMALL = 4;
// and to a whole number of points, never less than its box: iOS cuts a drawing's half points off, which SMALL times over left two points
// of the page showing under the foot's (seen on the Mac's photographs, 29 December 2026; a browser cuts nothing)
const whole = (n) => Math.ceil(n / SMALL) * SMALL;
const STEPS = 10; // places down a Fade where the light's fall is worked out

/* screen: { w, h }, and box: where on it this lies, so that its ground is the ground's own. solid: how much of its height, from the
   screen's edge in, is whole.

   The light here is not the wash's pictures but the same thing drawn: a row of its colours, and over them the ground's own colour as
   far as the light has fallen away. That is the wash exactly wherever it is the same all the way along (core/wash.js: the top of
   every page, and the foot's everywhere), needs no picture to be read first, and one drawing of it slides as the wash does. */
export const Fade = memo(function Fade({ screen, box, foot, solid = 0.5 }) {
  const C = useColours();
  const id = useName();
  const { left, top, width: w, height: h } = box;
  if (!(w > 0 && h > 0)) return null;
  const long = LONG * screen.w;
  const [lw, lh] = [whole(long), whole(h)]; // what the light is drawn for
  const ramp = (name) => (
    <>
      <LinearGradient id={`${name}g`} x1="0" y1={foot ? h : 0} x2="0" y2={foot ? 0 : h} gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
        <Stop offset={solid} stopColor="#FFFFFF" stopOpacity={1} />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
      </LinearGradient>
      <Mask id={`${name}m`} x="0" y="0" width={lw} height={lh} maskUnits="userSpaceOnUse"><Rect x={0} y={0} width={lw} height={lh} fill={`url(#${name}g)`} /></Mask>
    </>
  );
  const lines = C.plain ? null : (
    <View style={{ position: 'absolute', left: 0, top: 0 }}>
      <Svg width={w} height={h}>
        <Defs>{ramp(`${id}l`)}</Defs>
        <G mask={`url(#${id}lm)`}><G transform={`translate(${-left} ${-top})`}><Lines w={screen.w} h={screen.h} within={[left, top, left + w, top + h]} /></G></G>
      </Svg>
    </View>
  );
  if (C.plain) {
    return (
      <View {...hidden} style={{ width: w, height: h }}>
        <Svg width={w} height={h}><Defs>{ramp(id)}</Defs><Rect x={0} y={0} width={w} height={h} fill={C.bg} mask={`url(#${id}m)`} /></Svg>
      </View>
    );
  }
  const look = C.dark ? 'dark' : 'light';
  const set = LOOKS[look];
  // which light lies here: the foot's from where it starts, else the top's
  const part = (top + h / 2) / screen.h > PARTS.foot.top ? 'foot' : 'top';
  const seen = (y) => { const v = (top + y) / screen.h; return part === 'foot' ? footFall(v) * set.foot : topFall(v, set.veil); };
  return (
    <View {...hidden} style={{ width: w, height: h, overflow: 'hidden' }}>
      <Animated.View style={{ position: 'absolute', left: -left, top: 0, width: long, height: h, transform: [{ translateX: slideOf(part, screen.w) }] }}>
        <View style={{ width: lw / SMALL, height: lh / SMALL, transformOrigin: 'top left', transform: [{ scale: SMALL }] }}>
          <Svg width={lw / SMALL} height={lh / SMALL} viewBox={`0 0 ${lw} ${lh}`} preserveAspectRatio="none">
            <Defs>
              {ramp(id)}
              <LinearGradient id={`${id}c`} x1="0" y1="0" x2={long} y2="0" gradientUnits="userSpaceOnUse">
                {coloursAlong(look, part === 'foot' ? 0.5 : 0).map(([at, colour], i) => <Stop key={i} offset={at} stopColor={colour} stopOpacity={1} />)}
              </LinearGradient>
              <LinearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
                {Array.from({ length: STEPS + 1 }, (_, i) => <Stop key={i} offset={i / STEPS} stopColor={set.ground} stopOpacity={1 - seen((i / STEPS) * h)} />)}
              </LinearGradient>
            </Defs>
            <G mask={`url(#${id}m)`}>
              <Rect x={0} y={0} width={lw} height={lh} fill={`url(#${id}c)`} />
              <Rect x={0} y={0} width={lw} height={lh} fill={`url(#${id}v)`} />
            </G>
          </Svg>
        </View>
      </Animated.View>
      {lines}
    </View>
  );
}, (a, b) => a.screen === b.screen && a.foot === b.foot && a.solid === b.solid && ['left', 'top', 'width', 'height'].every((k) => a.box[k] === b.box[k]));
