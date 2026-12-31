/* The scoreboard: iPhone out on the bench or by the net, showing the match Apple Watch is keeping (Francisco, 24 December
   2026: "The phone can be used as a tiny scoreboard instead"). Two halves, theirs and yours, each its points as large as
   they go; the sets and games small beside the name; between the halves what was just called, and at a change of ends the
   time. There is nothing to tap by mistake: the way out, the sound, a speaker to connect while there is none, and End Match,
   which asks first, come up for a moment when the screen is touched.
   Opened, with its sound on, it has the Watch's calls made here until the match is over, whatever is done with iPhone (umpire.js
   calling).
   Before the Watch has begun a match set up here, it waits; one begun and not yet played opens in its place (Opening.js); once one is won,
   it is the way to its page. */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { stayAwake } from '../awake';
import { boardOf, isOver, playNames, playUnder, serverOf, sideLabels, stateOf } from '../core/match';
import { isDecider } from '../core/score';
import { asOpened } from '../core/state';
import { previewScreen } from '../preview';
import { callOff, scoreboard, setSound, useUmpire } from '../umpire';
import { useEnd } from '../ui/end';
import { Ground } from '../ui/ground';
import { CloseIcon, FlagIcon, SpeakerIcon } from '../ui/icons';
import { Ball, Go, Round, Tx, useReduceMotion } from '../ui/kit';
import { Corner, useShape } from '../ui/page';
import { CAP, FIGURES, LINE, sizeFor, fitted, widthOf } from '../ui/shape';
import { SpeakerRound, useSpeaker } from '../ui/speaker';
import { themed, useColours } from '../ui/theme';
import Opening from './Opening';

const NATIVE = Platform.OS !== 'web';
const SHOWN_MS = 2800; // the buttons, after a touch
// (what is called keeps its hyphens whole where it takes two lines: a word joiner after each)
const said = (b, side) => (b.points[side] === 'Ad' ? 'advantage' : b.points[side] === '' ? '40' : b.points[side] === '0' && !b.tiebreak ? 'love' : b.points[side]);

// "Change of ends 1:24", drawn again each second while it lasts.
function useRest(rest) {
  const left = rest ? Math.ceil((rest.until - Date.now()) / 1000) : 0;
  const [, tick] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const next = setTimeout(() => tick((n) => n + 1), Math.max(50, rest.until - Date.now() - (left - 1) * 1000));
    return () => clearTimeout(next);
  });
  if (left <= 0) return null;
  return `${rest.set ? 'Set break' : 'Change of ends'} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

// The points, or the sets once it is over, in a box as tall as the figures are: new ones rise into their place. Set tight, a
// figure would lose its last edge: each has room for it (EDGE), which to the right of the screen is taken back.
const EDGE = 0.06;
function Points({ words, lost, size, colour, faint, right }) {
  const reduce = useReduceMotion();
  const p = useRef(new Animated.Value(1)).current;
  const was = useRef(words);
  useEffect(() => {
    if (was.current === words) return;
    was.current = words;
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [words]);
  const parts = words.split(' ');
  return (
    <Animated.View style={{ height: size * CAP, flexDirection: 'row', gap: size * (0.14 - EDGE), opacity: Animated.multiply(p, faint ? 0.28 : 1), transform: [{ translateX: right ? size * EDGE : 0 }, { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : size * 0.06, 0] }) }] }}>
      {parts.map((t, i) => <Tx key={i} maxFontSizeMultiplier={1} style={{ color: colour, fontSize: size, lineHeight: Math.round(size * LINE), marginTop: Math.round((-size * (LINE - CAP)) / 2), fontWeight: '600', letterSpacing: -size * 0.055, paddingRight: size * EDGE, fontVariant: ['tabular-nums'], opacity: lost && lost[i] ? 0.32 : 1 }}>{t}</Tx>)}
    </Animated.View>
  );
}

export default function Board({ go, home }) {
  const C = useColours();
  const s = useS();
  const sh = useShape();
  const { match: told, matches, caption, sound, rest, warm: warming, opens, start } = useUmpire();
  const { match, warm } = asOpened({ match: told, warm: warming, opens });
  const [touched, setTouched] = useState(true);
  const [reader, setReader] = useState(false);
  const timer = useRef(null);
  const live = !!match && !isOver(match);
  const waiting = !live && start ? start : null;
  const [end, asking] = useEnd(live ? match : null);
  const heard = useSpeaker();
  const quiet = !!heard && !heard.outside && sound && (live || !!waiting); // its calls would come from iPhone's own speaker
  const last = useRef(null);
  if (match) last.current = match.id;

  useEffect(() => {
    scoreboard(true);
    AccessibilityInfo.isScreenReaderEnabled().then(setReader).catch(() => {});
    return () => { stayAwake(false); scoreboard(false); clearTimeout(timer.current); };
  }, []);
  // on for as long as there is a match to follow; once it is over iPhone may sleep
  useEffect(() => { stayAwake(live || !!waiting); }, [live, !!waiting]);
  const touch = () => { setTouched(true); clearTimeout(timer.current); if (!previewScreen) timer.current = setTimeout(() => setTouched(false), SHOWN_MS); };
  useEffect(touch, [!waiting]);
  // put away on the Watch: on to the match's own page, if it was one worth keeping
  useEffect(() => {
    if (match || waiting) return;
    if (last.current && matches.some((m) => m.id === last.current)) go('match', last.current, true); else home();
  }, [!match, !waiting]);
  const resting = useRest(live ? rest : null);
  if (!match && !waiting) return null;
  if (live && (warm || match.waits)) return <><Opening {...{ match, warm, home, end }} />{asking}</>;

  const setup = waiting ? waiting.setup : match.setup;
  // one to be played on is there as it stands
  const on = waiting && waiting.match ? playUnder(waiting.match, setup.format).match : null;
  const b = on ? boardOf(on) : waiting ? { points: ['0', '0'], games: null, sets: [], server: setup.server, over: false } : boardOf(match);
  const over = !waiting && !live;
  const serves = live ? serverOf(match) : null;
  const labels = sideLabels(setup);
  const next = !live ? null : b.tiebreak === 'match' ? 'Match tie-break' : b.tiebreak ? 'Tie-break' : isDecider(stateOf(match)) ? 'Sudden-death deuce' : null;
  // once it is kept, the way to its page stands where the words were
  const after = over && matches.some((m) => m.id === match.id) ? () => go('match', match.id, true) : null;
  const words = after ? '' : waiting ? (waiting.open === false ? `Open Umpire on Apple Watch to ${on ? 'play on' : 'begin'}.` : on ? 'Playing on…' : 'Starting on Apple Watch…')
    : over ? 'Game, set and match' : caption || resting || next || '';
  const { kind, side: beside, pad, mid, w, h, apart, points: size, room } = sh;
  const open = kind === 'open';
  const large = open || kind === 'tall';
  const nameSize = large ? 30 : 22;
  const shown = touched || reader || !!waiting;
  const aside = !shown || sh.column ? 0 : live ? 108 : 54; // the buttons are at either end of the words between

  // the games of each set, and of this one: smaller in a third, beside which there is still something to be said
  const columns = over ? 0 : b.sets.length + (b.games ? 1 : 0);
  const gz = beside ? sh.sets * (columns > 2 ? 0.7 : 1) : large ? 54 : 34;
  const half = (side) => {
    const colour = side ? C.ink : C.you;
    const score = over ? b.sets.map((x) => x[side]).join(' ') : b.points[side] || '40';
    const other = over ? null : b.points[side] === 'Ad' ? 0.82 : 1;
    const letters = over ? b.sets.reduce((n, x) => n + String(x[side]).length, 0) + Math.max(0, b.sets.length - 1) * 0.35 : 2;
    const fit = over ? Math.min(beside ? size : size * 0.86, room / (letters * FIGURES / 2)) : size * other;
    const pair = setup.kind === 'doubles' && serves != null && b.server === side ? playNames(setup)[side] : null;
    const games = [...b.sets.map((x) => ({ v: x[side], done: true })), ...(b.games ? [{ v: b.games[side] }] : [])];
    const nameRoom = (beside ? room : w - pad.l - pad.r - games.length * (large ? 46 : 32)) - 30;
    const fitName = sizeFor(labels[side], nameRoom, nameSize, 15);
    const name = (
      <View style={s.name}>
        <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={{ color: colour, fontSize: fitName, lineHeight: Math.round(nameSize * 1.3), fontWeight: '600', letterSpacing: -0.5 }}>
          {pair ? <><Tx style={serves === 0 ? null : s.partner}>{pair[0]}</Tx>{' & '}<Tx style={serves === 1 ? null : s.partner}>{pair[1]}</Tx></> : labels[side]}
        </Tx>
        {b.server === side && !over ? <Ball size={large ? 14 : 11} /> : null}
      </View>
    );
    const small = over || !games.length ? null : (
      <View style={[s.games, { gap: gz * 0.36 }]}>
        {games.map((g, i) => <Tx key={i} maxFontSizeMultiplier={1} style={{ color: colour, opacity: g.done ? (C.plain ? 0.7 : 0.42) : 1, fontSize: gz, lineHeight: Math.round(gz * LINE), marginVertical: Math.round(gz * (1.02 - LINE) / 2), fontWeight: '600', letterSpacing: -gz * 0.03, fontVariant: ['tabular-nums'] }}>{g.v}</Tx>)}
      </View>
    );
    const big = <Points words={score} lost={over ? b.sets.map((x) => x[side] < x[1 - side]) : null} size={Math.floor(fit)} colour={colour} faint={!!waiting || (!over && !b.points[side])} right={!beside} />;
    const label = `${labels[side]}${b.server === side && !over ? `, ${pair ? `${pair[serves]} ` : ''}serving` : ''}. ${over ? '' : `${said(b, side)}. `}${b.games ? `Games ${b.games[side]}. ` : ''}${b.sets.length ? `Sets ${b.sets.map((x) => x[side]).join(', ')}` : ''}`;
    if (beside) {
      return (
        <View key={side} accessible accessibilityLabel={label} style={[s.at, { left: side ? pad.l : mid + apart, width: room, top: pad.t, bottom: pad.b }]}>
          {name}
          <View style={s.middle}>{big}</View>
          <View style={{ minHeight: gz }}>{small}</View>
        </View>
      );
    }
    const line = <View style={s.line}>{name}{small}</View>;
    return (
      <View key={side} accessible accessibilityLabel={label} style={[s.at, { left: pad.l, right: pad.r }, side ? { top: pad.t, bottom: h - mid + apart, justifyContent: 'space-between' } : { top: mid + apart, bottom: pad.b, justifyContent: 'space-between' }]}>
        {side ? line : <View style={s.end}>{big}</View>}
        {side ? <View style={s.end}>{big}</View> : line}
      </View>
    );
  };

  // what is said between them; on its side, at the foot of your half, clear of its games
  const clear = beside && columns ? columns * gz * 0.64 + (columns - 1) * gz * 0.36 + 16 : 0;
  const most = large ? 24 : kind === 'low' ? 16 : 19;
  const longest = words.split(' ').reduce((a, x) => (x.length > a.length ? x : a), '');
  // upright on an iPhone three buttons leave little between them: the longest of what is said stands to one side, with no line by it (four, and it takes two lines, no word of it broken)
  const space = w - pad.l - pad.r - 2 * aside;
  const long = words.length > 22 || widthOf(words) * most + 44 > space;
  const past = live && aside && !quiet && widthOf(words) * most > space ? 54 : aside;
  const callSize = beside ? sizeFor(longest, w - pad.r - mid - apart - clear, most, 13, 0.56) : past === aside ? fitted(longest, space - 8, most) : fitted(words, space + aside - past - 6, most, 16);
  const call = <Tx maxFontSizeMultiplier={1.2} accessibilityLiveRegion="polite" numberOfLines={beside ? 3 : 2} style={[s.call, { fontSize: callSize, lineHeight: Math.round(callSize * 1.25), textAlign: beside ? 'right' : 'center' }]}>{words.replace(/-/g, '-\u2060')}</Tx>;
  const between = beside
    ? <View style={[s.at, s.say, { left: mid + apart + clear, right: pad.r, bottom: pad.b, alignItems: 'flex-end' }]}>{call}</View>
    : (
      <View style={[s.at, s.across, { left: pad.l + aside, right: pad.r + past, top: mid - 24 }]}>
        {after || long ? null : <View style={s.rule} />}{words ? call : null}{!words || long ? null : <View style={s.rule} />}
      </View>
    );
  // called off, it is back where it was set up, with everything as it was chosen
  const shut = waiting ? () => { callOff(); if (on) go('match', on.id, true); else go('new', null, true); } : home;
  const close = <Round icon={CloseIcon} label={waiting ? 'Call the Match Off' : 'Close the Scoreboard'} gone={!shown} onPress={shut} />;
  const speaker = waiting ? null : <Round icon={SpeakerIcon} picture={{ muted: !sound }} gone={!shown} label={sound ? 'Turn iPhone’s Calls Off' : 'Turn iPhone’s Calls On'} onPress={() => { touch(); setSound(!sound); }} />;
  const connect = quiet ? <SpeakerRound gone={!shown} /> : null;
  const flag = live ? <Round icon={FlagIcon} label="End Match" gone={!shown} onPress={() => { touch(); end(); }} /> : null;
  return (
    <Pressable style={s.fill} onPress={touch} accessible={false}>
      <StatusBar style={C.dark ? 'light' : 'dark'} hidden={kind === 'phone' || (kind === 'low' && !sh.column)} />
      <Ground w={w} h={h} quiet />
      {half(1)}
      {half(0)}
      {beside && !open ? <View style={[s.at, s.fold, { left: mid, top: '22%', bottom: '22%' }]} /> : null}
      {between}
      {after ? <View style={[s.at, beside ? { left: mid + apart, right: pad.r, bottom: pad.b } : { left: pad.l + 40, right: pad.r + 40, top: mid - 28 }]}><Go title="See the Match" onPress={after} /></View> : null}
      {sh.column || beside ? <Corner shape={sh}>{[close, speaker, connect, flag].filter(Boolean)}</Corner> : after ? <View style={[s.at, { right: pad.r - 4, top: pad.t - 4 }]}>{close}</View> : (
        <>
          <View style={[s.at, { left: pad.l - 4, top: mid - 22 }]}>{close}</View>
          <View style={[s.at, { left: pad.l + 50, top: mid - 22 }]}>{flag}</View>
          <View style={[s.at, { right: pad.r - 4, top: mid - 22 }]}>{speaker || connect}</View>
          {speaker && connect ? <View style={[s.at, { right: pad.r + 50, top: mid - 22 }]}>{connect}</View> : null}
        </>
      )}
      {asking}
    </Pressable>
  );
}

const useS = themed((C) => StyleSheet.create({
  fill: { flex: 1 },
  at: { position: 'absolute' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  partner: { opacity: 0.45 },
  games: { flexDirection: 'row' },
  middle: { flex: 1, justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  end: { alignItems: 'flex-end' },
  call: { color: C.ink, fontWeight: '500', letterSpacing: -0.2, flexShrink: 1, fontVariant: ['tabular-nums'] },
  say: { justifyContent: 'flex-end' },
  across: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: C.line, minWidth: 8 },
  fold: { width: StyleSheet.hairlineWidth, backgroundColor: C.line },
}));
