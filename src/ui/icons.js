/* The pictures, each on a 24-point grid. They are decoration: the button or row they sit in carries the name VoiceOver
   reads. On iPhone a picture is Apple's own symbol, in the middle of the same box and as large as the drawing it stands
   for; in a browser the app draws its own (react-native-svg). One picture means one thing, here and on Apple Watch: the
   megaphone calls the score now, the speaker is whether calls are on. */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { STARS } from '../core/stars';
import { SymbolView } from './symbol';
import { useColours, useReduceMotion } from './theme';

// The colour asked for, else the page's ink.
function useInk(given) {
  const C = useColours();
  return given || C.ink;
}

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
const line = (color, w = 2) => ({ stroke: color, strokeWidth: w, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' });

function Icon({ size = 22, children, box = 24 }) {
  return <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} {...hidden}>{children}</Svg>;
}

/* Apple's symbol `name` where the build has them, else the drawing. fill: how much of the box the drawing's longer
   side takes, so the symbol (fitted to its own box) comes out the same size. */
function SF({ name, size, color, fill, weight = 'medium', drawn, moves }) {
  if (!SymbolView) return drawn;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} {...hidden}>
      <SymbolView name={name} size={Math.round(size * fill)} tintColor={color} weight={weight} type="monochrome" fallback={drawn} {...(moves ? { animationSpec: moves } : null)} />
    </View>
  );
}

/* An AI's words, as apps mark them (sparkles.js). twinkling: while it writes; its three stars one after another where the app draws them,
   and iOS's own pulse on iPhone. */
const PULSE = { effect: { type: 'pulse' }, repeating: true };
export function SparklesIcon({ size = 20, color: given, twinkling }) {
  const color = useInk(given);
  const beat = useRef(new Animated.Value(0)).current;
  const drawing = !!twinkling && !SymbolView;
  useEffect(() => {
    if (!drawing) return undefined;
    const all = Animated.loop(Animated.timing(beat, { toValue: 1, duration: 2100, easing: Easing.linear, useNativeDriver: false }));
    all.start();
    return () => { all.stop(); beat.setValue(0); };
  }, [drawing]);
  const drawn = (
    <View style={{ width: size, height: size }} {...hidden}>
      {STARS.map((d, i) => {
        // a dip in the light of each, a sixth of the way round after the one before
        const at = [0, 0.25, 0.5].map((x) => x + i / 6);
        return (
          <Animated.View key={i} style={[StyleSheet.absoluteFill, drawing ? { opacity: beat.interpolate({ inputRange: [0, ...at, 1].map((x, k) => x + k * 1e-4), outputRange: [1, 1, 0.25, 1, 1] }) } : null]}>
            <Icon size={size}><Path d={d} fill={color} stroke={color} strokeWidth={0.9} strokeLinejoin="round" /></Icon>
          </Animated.View>
        );
      })}
    </View>
  );
  return <SF name="sparkles" size={size} color={color} fill={0.92} drawn={drawn} moves={twinkling ? PULSE : null} />;
}

export function Chevron({ size = 22, color: given, dir = 'left' }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d={dir === 'left' ? 'M14.5 5 7.5 12l7 7' : 'M9.5 5l7 7-7 7'} {...line(color, 2.4)} /></Icon>;
  return <SF name={dir === 'left' ? 'chevron.left' : 'chevron.right'} size={size} color={color} fill={0.6} weight="semibold" drawn={drawn} />;
}

// A chevron at the end of a row that opens under itself: it points down while what it opened is shown.
export function Turning({ open, size = 16 }) {
  const C = useColours();
  const reduce = useReduceMotion();
  const at = useRef(new Animated.Value(open ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) at.setValue(open ? 1 : 0); else Animated.timing(at, { toValue: open ? 1 : 0, duration: 260, easing: Easing.bezier(0.25, 0.8, 0.25, 1), useNativeDriver: Platform.OS !== 'web' }).start();
  }, [open, reduce]);
  return <Animated.View style={{ transform: [{ rotate: at.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }}><Chevron dir="right" size={size} color={C.faint} /></Animated.View>;
}

export function CloseIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M6 6l12 12M18 6L6 18" {...line(color, 2.4)} /></Icon>;
  return <SF name="xmark" size={size} color={color} fill={0.68} weight="semibold" drawn={drawn} />;
}

export function SpeakerIcon({ size = 22, color: given, muted }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M3.5 9.5h3.2l4.8-4v13l-4.8-4H3.5z" fill={color} />
      {muted
        ? <Path d="M15.5 9.5l5 5m0-5l-5 5" {...line(color, 2)} />
        : <Path d="M14.8 9a4.2 4.2 0 0 1 0 6M17.4 6.4a8 8 0 0 1 0 11.2" {...line(color, 1.9)} />}
    </Icon>
  );
  return <SF name={muted ? 'speaker.slash.fill' : 'speaker.wave.2.fill'} size={size} color={color} fill={0.76} drawn={drawn} />;
}

// A speaker to connect, where the umpire is heard through: the one above is whether calls are on. Bluetooth's own mark is a trademark, and Apple has no symbol of it.
export function LoudspeakerIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Rect x={5.5} y={2.8} width={13} height={18.4} rx={2.6} {...line(color, 1.9)} /><Circle cx={12} cy={14.2} r={3.5} {...line(color, 1.9)} /><Circle cx={12} cy={7.2} r={1.5} fill={color} /></Icon>;
  return <SF name="hifispeaker" size={size} color={color} fill={0.84} drawn={drawn} />;
}

export function ShareIcon({ size = 20, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M12 14.5V3.5m0 0L8 7.5m4-4l4 4" {...line(color, 2)} />
      <Path d="M7.5 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5" {...line(color, 2)} />
    </Icon>
  );
  return <SF name="square.and.arrow.up" size={size} color={color} fill={0.74} drawn={drawn} />;
}

export function TickIcon({ size = 20, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12.5l4.6 4.6L19 7.5" {...line(color, 2.8)} /></Icon>;
  return <SF name="checkmark" size={size} color={color} fill={0.72} weight="bold" drawn={drawn} />;
}

export function WatchIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Rect x={6.5} y={6.5} width={11} height={11} rx={3.2} {...line(color, 1.9)} />
      <Path d="M9 6.3l.6-3.3h4.8l.6 3.3M9 17.7l.6 3.3h4.8l.6-3.3" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="applewatch" size={size} color={color} fill={0.82} drawn={drawn} />;
}

// The matches played.
// filled: as a tab's picture is, The Tennis Broker's History among them
export function ClockIcon({ size = 24, color: given, filled }) {
  const color = useInk(given);
  const C = useColours();
  const drawn = filled
    ? <Icon size={size}><Circle cx={12} cy={12} r={9.2} fill={color} /><Path d="M12 7.3V12l3.2 2" {...line(C.bg, 1.9)} /></Icon>
    : <Icon size={size}><Circle cx={12} cy={12} r={8.5} {...line(color, 1.9)} /><Path d="M12 7.3V12l3.2 2" {...line(color, 1.9)} /></Icon>;
  return <SF name={filled ? 'clock.fill' : 'clock'} size={size} color={color} fill={0.78} drawn={drawn} />;
}

/* The app's places, as The Tennis Broker's tabs have them: a house is where the app opens, two people the players; and rising bars, solid
   as those are, how their tennis is changing. */
export function HouseIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M12 3.4 2.9 11.2h2.3v8.2c0 .6.5 1.1 1.1 1.1h3.6v-5.6h4.2v5.6h3.6c.6 0 1.1-.5 1.1-1.1v-8.2h2.3z" fill={color} stroke={color} strokeWidth={1} strokeLinejoin="round" /></Icon>;
  return <SF name="house.fill" size={size} color={color} fill={0.8} drawn={drawn} />;
}
export function BarsIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M4.2 13.2h2.6c.7 0 1.2.5 1.2 1.2v4.8c0 .7-.5 1.2-1.2 1.2H4.2c-.7 0-1.2-.5-1.2-1.2v-4.8c0-.7.5-1.2 1.2-1.2zM10.7 8.4h2.6c.7 0 1.2.5 1.2 1.2v9.6c0 .7-.5 1.2-1.2 1.2h-2.6c-.7 0-1.2-.5-1.2-1.2V9.6c0-.7.5-1.2 1.2-1.2zM17.2 3.6h2.6c.7 0 1.2.5 1.2 1.2v14.4c0 .7-.5 1.2-1.2 1.2h-2.6c-.7 0-1.2-.5-1.2-1.2V4.8c0-.7.5-1.2 1.2-1.2z" fill={color} /></Icon>;
  return <SF name="chart.bar.fill" size={size} color={color} fill={0.8} drawn={drawn} />;
}
export function PeopleIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={8.6} cy={8.3} r={3.5} fill={color} />
      <Path d="M1.8 19.3c0-3.7 3-6.3 6.8-6.3s6.8 2.6 6.8 6.3c0 .5-.4.9-.9.9H2.7c-.5 0-.9-.4-.9-.9z" fill={color} />
      <Circle cx={17.1} cy={9.2} r={2.8} fill={color} />
      <Path d="M17 13.6c3 0 5.4 2 5.4 5 0 .5-.4.9-.9.9h-4.3c.1-.3.1-.6.1-.9 0-1.9-.7-3.6-2-4.8.5-.1 1.1-.2 1.7-.2z" fill={color} />
    </Icon>
  );
  return <SF name="person.2.fill" size={size} color={color} fill={0.9} drawn={drawn} />;
}
// Somebody new to the players.
export function AddPersonIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={10} cy={8} r={3.6} {...line(color, 1.9)} />
      <Path d="M3.2 19.6c0-3.6 3-6.2 6.8-6.2 1.5 0 2.9.4 4 1.1" {...line(color, 1.9)} />
      <Path d="M18.2 14.2v6.4M15 17.4h6.4" {...line(color, 2)} />
    </Icon>
  );
  return <SF name="person.badge.plus" size={size} color={color} fill={0.84} drawn={drawn} />;
}

// The end of a match, as on Apple Watch (RootView.swift).
export function FlagIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M5.5 3.8v16.7" {...line(color, 2)} />
      <Path d="M5.5 4.6h13v9h-13z" {...line(color, 1.7)} />
      <Path d="M5.5 4.6h4.33v3H5.5zM14.17 4.6h4.33v3h-4.33zM9.83 7.6h4.34v3H9.83zM5.5 10.6h4.33v3H5.5zM14.17 10.6h4.33v3h-4.33z" fill={color} />
    </Icon>
  );
  return <SF name="flag.checkered" size={size} color={color} fill={0.8} drawn={drawn} />;
}

// Settings.
export function GearIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d={GEAR} {...line(color, 1.9)} /><Circle cx={12} cy={12} r={3.1} {...line(color, 1.9)} /></Icon>;
  return <SF name="gearshape" size={size} color={color} fill={0.82} drawn={drawn} />;
}
const GEAR = (() => {
  const at = (r, a) => `${(12 + r * Math.cos(a)).toFixed(2)} ${(12 + r * Math.sin(a)).toFixed(2)}`;
  const out = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    out.push(`${i ? 'L' : 'M'}${at(7, a - 0.27)}`, `L${at(9.2, a - 0.17)}`, `L${at(9.2, a + 0.17)}`, `L${at(7, a + 0.27)}`);
  }
  return `${out.join('')}Z`;
})();

// A report: a page with its lines.
export function ReportIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M7.5 3.8h6.2l4.3 4.3v10.6a1.6 1.6 0 0 1-1.6 1.6H7.5a1.6 1.6 0 0 1-1.6-1.6V5.4a1.6 1.6 0 0 1 1.6-1.6zM13.4 4v4.4h4.4M9 12.4h6M9 16h6" {...line(color, 1.8)} /></Icon>;
  return <SF name="doc.text" size={size} color={color} fill={0.8} drawn={drawn} />;
}

// Editing: a player's name.
export function PencilIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M4.5 19.5l1-4.2L16.2 4.6a1.6 1.6 0 0 1 2.3 0l.9.9a1.6 1.6 0 0 1 0 2.3L8.7 18.5z M14.4 6.4l3.2 3.2" {...line(color, 1.9)} /></Icon>;
  return <SF name="pencil" size={size} color={color} fill={0.72} drawn={drawn} />;
}

export function PlayIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M8 5.5v13l10.5-6.5z" fill={color} /></Icon>;
  return <SF name="play.fill" size={size} color={color} fill={0.62} drawn={drawn} />;
}

export function StopIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Rect x={7} y={7} width={10} height={10} rx={2} fill={color} /></Icon>;
  return <SF name="stop.fill" size={size} color={color} fill={0.5} drawn={drawn} />;
}

export function PlusIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M12 5v14M5 12h14" {...line(color, 2.2)} /></Icon>;
  return <SF name="plus" size={size} color={color} fill={0.66} weight="semibold" drawn={drawn} />;
}

export function MinusIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12h14" {...line(color, 2.2)} /></Icon>;
  return <SF name="minus" size={size} color={color} fill={0.66} weight="semibold" drawn={drawn} />;
}

// A choice among a few, where iOS doesn't draw it itself (menu.js).
export function ArrowsIcon({ size = 13, color: given }) {
  const color = useInk(given);
  return <Icon size={size}><Path d="m7 9 5-5 5 5M7 15l5 5 5-5" {...line(color, 2.8)} /></Icon>;
}

// What an account is for: matches kept, on the web, and by a link.
export function CloudIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M7 18.5h10a4 4 0 0 0 .6-8 5.8 5.8 0 0 0-11.2-.9A4.5 4.5 0 0 0 7 18.5z" {...line(color)} /></Icon>;
  return <SF name="icloud" size={size} color={color} fill={0.86} drawn={drawn} />;
}
// What is asked for one: a passkey, and a first name.
export function KeyIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Circle cx={8} cy={8.4} r={4.4} {...line(color)} /><Path d="M11.2 11.6l8.3 8.3M16 16.4l2.4-2.4" {...line(color)} /></Icon>;
  return <SF name="key" size={size} color={color} fill={0.84} drawn={drawn} />;
}
export function PersonIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Circle cx={12} cy={8} r={3.8} {...line(color)} /><Path d="M4.8 19.8c0-3.8 3.2-6.4 7.2-6.4s7.2 2.6 7.2 6.4" {...line(color)} /></Icon>;
  return <SF name="person" size={size} color={color} fill={0.82} drawn={drawn} />;
}
export function WebIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Circle cx={12} cy={12} r={8.5} {...line(color)} /><Path d="M3.5 12h17M12 3.5c5 5 5 12 0 17c-5-5-5-12 0-17z" {...line(color, 1.7)} /></Icon>;
  return <SF name="globe" size={size} color={color} fill={0.8} drawn={drawn} />;
}
export function LinkIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" {...line(color)} /></Icon>;
  return <SF name="link" size={size} color={color} fill={0.82} drawn={drawn} />;
}
