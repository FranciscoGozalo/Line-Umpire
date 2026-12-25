/* The pictures, each on a 24-point grid. They are decoration: the button or row they sit in carries the name VoiceOver
   reads. On iPhone a picture is Apple's own symbol, in the middle of the same box and as large as the drawing it stands
   for; in a browser the app draws its own (react-native-svg). One picture means one thing, here and on Apple Watch: the
   megaphone calls the score now, the speaker is whether calls are on. */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { SymbolView } from './symbol';
import { useColours } from './theme';

// The colour asked for, else the theme's own for where the picture is drawn: its ink (or, for a chevron, faint).
function useInk(given, kind = 'ink') {
  const C = useColours();
  return given || C[kind];
}

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' };
const line = (color, w = 2) => ({ stroke: color, strokeWidth: w, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' });

function Icon({ size = 22, children, box = 24 }) {
  return <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} {...hidden}>{children}</Svg>;
}

/* Apple's symbol `name` where the build has them, else the drawing. fill: how much of the box the drawing's longer
   side takes, so the symbol (fitted to its own box) comes out the same size. */
function SF({ name, size, color, fill, weight = 'medium', drawn }) {
  if (!SymbolView) return drawn;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} {...hidden}>
      <SymbolView name={name} size={Math.round(size * fill)} tintColor={color} weight={weight} type="monochrome" fallback={drawn} />
    </View>
  );
}

export function Chevron({ size = 22, color: given, dir = 'left' }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d={dir === 'left' ? 'M14.5 5 7.5 12l7 7' : 'M9.5 5l7 7-7 7'} {...line(color, 2.4)} /></Icon>;
  return <SF name={dir === 'left' ? 'chevron.left' : 'chevron.right'} size={size} color={color} fill={0.6} weight="semibold" drawn={drawn} />;
}

export function Disclosure({ color: given, size = 16 }) {
  const color = useInk(given, 'faint');
  const drawn = <Icon size={size}><Path d="M9 5l7 7-7 7" {...line(color, 2.6)} /></Icon>;
  return <SF name="chevron.right" size={size} color={color} fill={0.6} weight="semibold" drawn={drawn} />;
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

export function UndoIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M9 5.5 4.5 10 9 14.5" {...line(color, 2)} />
      <Path d="M4.8 10h9.7a5 5 0 0 1 0 10H11" {...line(color, 2)} />
    </Icon>
  );
  return <SF name="arrow.uturn.backward" size={size} color={color} fill={0.66} weight="semibold" drawn={drawn} />;
}

export function TickIcon({ size = 20, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12.5l4.6 4.6L19 7.5" {...line(color, 2.8)} /></Icon>;
  return <SF name="checkmark" size={size} color={color} fill={0.72} weight="bold" drawn={drawn} />;
}

export function KeyIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={8} cy={12} r={4.5} {...line(color, 1.9)} />
      <Path d="M12.5 12h9M18.5 12v3.5M21.5 12v2.5" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="key.horizontal" size={size} color={color} fill={0.78} drawn={drawn} />;
}

export function MatchIcon({ size = 24, color: given }) {
  const color = useInk(given);
  return (
    <Icon size={size}>
      <Circle cx={4} cy={7.5} r={1.9} fill={color} />
      <Path d="M8 7.5h6.5M8 16.5h6.5" {...line(color, 2)} />
      <Rect x={17} y={4.5} width={4.5} height={6} rx={1.3} {...line(color, 1.8)} />
      <Rect x={17} y={13.5} width={4.5} height={6} rx={1.3} {...line(color, 1.8)} />
    </Icon>
  );
}

// Whoever has played.
export function PeopleIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={9} cy={8} r={3.4} {...line(color, 1.9)} />
      <Path d="M2.8 19.2c.4-3.6 2.9-5.6 6.2-5.6s5.8 2 6.2 5.6z" {...line(color, 1.9)} />
      <Path d="M15.6 5a3.2 3.2 0 0 1 0 6.1M17.6 13.9c2.1.7 3.4 2.5 3.7 5.3h-2.4" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="person.2" size={size} color={color} fill={0.86} drawn={drawn} />;
}

export function ArrowIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12h14M13 6l6 6-6 6" {...line(color, 2.6)} /></Icon>;
  return <SF name="arrow.right" size={size} color={color} fill={0.62} weight="bold" drawn={drawn} />;
}

// Calling the score out: Say It Again, and the page of the calls' own settings.
export function CallIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M4 10v4a1 1 0 0 0 1 1h2.2L17 19.5v-15L7.2 9H5a1 1 0 0 0-1 1z" fill={color} />
      <Path d="M8 15.5l1.2 4.3h2.3l-1-3.4M19.6 9.6a4 4 0 0 1 0 4.8" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="megaphone.fill" size={size} color={color} fill={0.8} drawn={drawn} />;
}

// The other side serves.
export function SwapIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M8 19V5m0 0L4.5 8.5M8 5l3.5 3.5M16 5v14m0 0l3.5-3.5M16 19l-3.5-3.5" {...line(color, 2)} /></Icon>;
  return <SF name="arrow.up.arrow.down" size={size} color={color} fill={0.7} weight="semibold" drawn={drawn} />;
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
