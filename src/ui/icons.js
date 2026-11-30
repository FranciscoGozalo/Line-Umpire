/* The pictures, each on a 24-point grid unless it says otherwise. They are decoration: the button or row they sit in
   carries the name VoiceOver reads.

   Where the build has Apple's own symbols (SF Symbols: 0.3.0 and later on iPhone, symbol.ios.js) a picture with the
   same meaning is Apple's, in the middle of the same box and as large as the drawing it stands for; everywhere else
   (0.2.0, the browser preview) the app draws its own (react-native-svg). The two-coloured record dot, Sessions' and
   Match's pictures (Apple has none that means either) and the moving guidance pictures are always the app's own. */
import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { SymbolView } from './symbol';
import { BRAND, useColours } from './theme';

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

export function RecordDot({ size = 22, color = '#FF453A', ring = '#fff' }) {
  return (
    <Icon size={size}>
      <Circle cx={12} cy={12} r={9.5} stroke={ring} strokeWidth={1.8} fill="none" />
      <Circle cx={12} cy={12} r={6} fill={color} />
    </Icon>
  );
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

export function EyeIcon({ size = 22, color: given, off }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" {...line(color, 1.9)} />
      <Circle cx={12} cy={12} r={3} fill={color} />
      {off ? <Path d="M4.5 4.5l15 15" {...line(color, 2)} /> : null}
    </Icon>
  );
  return <SF name={off ? 'eye.slash' : 'eye'} size={size} color={color} fill={0.82} drawn={drawn} />;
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

export function TrashIcon({ size = 20, color: given }) {
  const color = useInk(given, 'dangerInk');
  const drawn = (
    <Icon size={size}>
      <Path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12M10 10.5v5.5m4-5.5v5.5" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="trash" size={size} color={color} fill={0.7} drawn={drawn} />;
}

/* The pictures of a page's ways on, for where they are discs in the system's strip (ui/layout.js): a camera for Test
   Clips, a play disc for Try It Here, a ticked list for Back to Checks, and an arrow for the page's main step. */
export function ClipIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Rect x={3} y={6} width={13} height={12} rx={3} {...line(color, 1.9)} />
      <Path d="M16 10.5l5-3v9l-5-3z" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="video" size={size} color={color} fill={0.78} drawn={drawn} />;
}

export function PlayIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={12} cy={12} r={9} {...line(color, 1.9)} />
      <Path d="M10 8.5v7l6-3.5z" {...line(color, 1.9)} fill={color} />
    </Icon>
  );
  return <SF name="play.circle" size={size} color={color} fill={0.78} drawn={drawn} />;
}

export function ChecksIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M2.8 5.8l1.9 1.9L8 4M2.8 12l1.9 1.9L8 10.2M2.8 18.2l1.9 1.9L8 16.4" {...line(color, 1.9)} />
      <Path d="M12 6h9.2M12 12.2h9.2M12 18.4h9.2" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="checklist" size={size} color={color} fill={0.78} drawn={drawn} />;
}

// A tick: the court the phone found by itself (Aim), in its green disc.
export function TickIcon({ size = 20, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12.5l4.6 4.6L19 7.5" {...line(color, 2.8)} /></Icon>;
  return <SF name="checkmark" size={size} color={color} fill={0.72} weight="bold" drawn={drawn} />;
}

// A cross: the way out of a view laid over another (the call's own view).
export function CloseIcon({ size = 18, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M6 6l12 12M18 6L6 18" {...line(color, 2.4)} /></Icon>;
  return <SF name="xmark" size={size} color={color} fill={0.54} weight="semibold" drawn={drawn} />;
}

// The sessions called so far: a court from above with a ball on it, as looking back draws them.
export function SessionsIcon({ size = 24, color: given }) {
  const color = useInk(given);
  return (
    <Icon size={size}>
      <Rect x={2.5} y={5.5} width={19} height={13} rx={2} {...line(color, 1.8)} />
      <Path d="M12 5.5v13M6.5 9v6M17.5 9v6" {...line(color, 1.5)} />
      <Circle cx={15} cy={11.2} r={1.9} fill={color} />
    </Icon>
  );
}

export function ArrowIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = <Icon size={size}><Path d="M5 12h14M13 6l6 6-6 6" {...line(color, 2.6)} /></Icon>;
  return <SF name="arrow.right" size={size} color={color} fill={0.62} weight="bold" drawn={drawn} />;
}

/* A match: two rows of a scoreboard, a name and a score each, the ball beside the side serving. Drawn without a
   frame, so it never reads as Sessions' court beside it (in the strip of a closed, upright iPhone Duo they are
   neighbours). For the Match way in, wherever it is drawn. */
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

// Taking the last point back: an arrow turning back on itself.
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

// A let, the serve played again: a tennis ball, as the Apple Watch's Let has it.
export function LetIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={12} cy={12} r={8} {...line(color, 2)} />
      <Path d="M5.6 7.2c2.2 1.4 3.3 3 3.3 4.8s-1.1 3.4-3.3 4.8M18.4 7.2c-2.2 1.4-3.3 3-3.3 4.8s1.1 3.4 3.3 4.8" {...line(color, 1.7)} />
    </Icon>
  );
  return <SF name="tennisball" size={size} color={color} fill={0.72} weight="semibold" drawn={drawn} />;
}

// A key, for the ElevenLabs Key page.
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

// Apple's own picture for choosing a speaker is drawn by iOS; this one stands beside a speaker's name.
export function SpeakerBox({ size = 28, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Rect x={6} y={2.5} width={12} height={19} rx={3} {...line(color, 1.8)} />
      <Circle cx={12} cy={14.5} r={3.2} {...line(color, 1.8)} />
      <Circle cx={12} cy={7} r={1.2} fill={color} />
    </Icon>
  );
  return <SF name="hifispeaker" size={size} color={color} fill={0.8} weight="regular" drawn={drawn} />;
}

/* A phone, upright and faint, and the same phone on its side, with the arrow between them. turn (0 to 1) is how far
   round the bright phone has come: the guidance screen moves it, or draws it at 1 with Reduce Motion. */
export function PhoneTurn({ size = 132, color: given, accent = BRAND.lime, turn = 1 }) {
  const color = useInk(given);
  const angle = -90 * turn;
  return (
    <Svg width={size} height={size} viewBox="0 0 132 132" {...hidden}>
      <Rect x={47} y={30} width={38} height={72} rx={8} stroke={color} strokeOpacity={0.28} strokeWidth={2.5} fill="none" strokeDasharray="5 5" />
      <G transform={`rotate(${angle} 66 66)`}>
        <Rect x={47} y={30} width={38} height={72} rx={8} stroke={color} strokeWidth={3} fill="#18211C" />
        <Rect x={59} y={35} width={14} height={4.5} rx={2.25} fill={color} />
      </G>
      <Path d="M43.2 17.1A54 54 0 0 0 15.3 47.5" {...line(accent, 3.5)} />
      <Path d="M24.3 41.2 15.3 47.5 12.5 36.9" {...line(accent, 3.5)} />
    </Svg>
  );
}

/* An iPhone Duo, open and faint, and the same phone closed and on its side, bright. close (0 to 1) is how far its two
   halves have come together: the guidance screen moves it, or draws it at 1 with Reduce Motion. */
export function DuoClose({ size = 148, color: given, accent = BRAND.lime, close = 1 }) {
  const color = useInk(given);
  // the open Duo is 96 wide; closing, each half slides towards the hinge until one half is left
  const half = 48 - 24 * close;
  return (
    <Svg width={size} height={size * 0.78} viewBox="0 0 148 116" {...hidden}>
      <Rect x={26} y={20} width={96} height={76} rx={9} stroke={color} strokeOpacity={0.28} strokeWidth={2} fill="none" strokeDasharray="5 5" />
      <Path d="M74 22v72" stroke={color} strokeOpacity={0.28} strokeWidth={2} strokeDasharray="5 5" />
      <Rect x={74 - half} y={20 + 11 * close} width={2 * half} height={76 - 22 * close} rx={9} stroke={color} strokeWidth={2.5} fill="#18211C" />
      {close < 0.98 ? <Path d={`M74 ${22 + 11 * close}v${72 - 22 * close}`} stroke={color} strokeOpacity={0.5} strokeWidth={1.5} /> : <Rect x={74 + half - 9} y={51} width={4} height={14} rx={2} fill={color} />}
      <Path d="M8 58h12m-5-5 5 5-5 5" {...line(accent, 3)} />
      <Path d="M140 58h-12m5-5-5 5 5 5" {...line(accent, 3)} />
    </Svg>
  );
}

/* Sharing the calls with a second phone (the live link): a QR code's three corners and a few of its squares, Apple's
   own picture for one where the build has it. */
export function QrIcon({ size = 22, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Rect x={3.5} y={3.5} width={6.5} height={6.5} rx={1.4} {...line(color, 1.8)} />
      <Rect x={14} y={3.5} width={6.5} height={6.5} rx={1.4} {...line(color, 1.8)} />
      <Rect x={3.5} y={14} width={6.5} height={6.5} rx={1.4} {...line(color, 1.8)} />
      <Rect x={14} y={14} width={2.6} height={2.6} rx={0.5} fill={color} />
      <Rect x={17.9} y={17.9} width={2.6} height={2.6} rx={0.5} fill={color} />
      <Rect x={14} y={17.9} width={2.6} height={2.6} rx={0.5} fill={color} />
    </Icon>
  );
  return <SF name="qrcode" size={size} color={color} fill={0.74} drawn={drawn} />;
}

// Following another phone over the live link: a point sending out waves either way, as Apple draws one that is live.
export function LiveIcon({ size = 24, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Circle cx={12} cy={12} r={2.2} fill={color} />
      <Path d="M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.3 5.3a9.5 9.5 0 0 0 0 13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4" {...line(color, 1.9)} />
    </Icon>
  );
  return <SF name="dot.radiowaves.left.and.right" size={size} color={color} fill={0.84} drawn={drawn} />;
}

// Words passed on to another app: a link, as two links of a chain.
export function LinkIcon({ size = 20, color: given }) {
  const color = useInk(given);
  const drawn = (
    <Icon size={size}>
      <Path d="M10.5 13.5a3.6 3.6 0 0 0 5.1 0l3.3-3.3a3.6 3.6 0 0 0-5.1-5.1l-1 1" {...line(color, 2)} />
      <Path d="M13.5 10.5a3.6 3.6 0 0 0-5.1 0l-3.3 3.3a3.6 3.6 0 0 0 5.1 5.1l1-1" {...line(color, 2)} />
    </Icon>
  );
  return <SF name="link" size={size} color={color} fill={0.74} drawn={drawn} />;
}
