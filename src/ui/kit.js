/* What every page is made of: words, rows with a hairline between them, and the few things to press. Buttons are glass and
   float; the rows of a page are plain and are pressed whole. The least there is to press is 44 points. */
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Panel } from './card';
import { useDrawn } from './drawn';
import { Glass, liquidGlass } from './glass';
import { Chevron, TickIcon } from './icons';
import { previewLooks } from '../preview';
import { themed, useBig, useColours, useLarger, useReduceMotion, useType } from './theme';
import { tick } from './touch';

export { useReduceMotion } from './theme';
export const SIDE = 18; // from a panel's edge to its words

/* Words grow with Larger Text as iOS's own do: what is read to twice its size and more, what is large already by less. Where there is
   room for no more, or it is drawn to fit, maxFontSizeMultiplier says so. */
const Within = createContext(false); // words within a line of words grow as the line does
export const grows = (size) => (size >= 30 ? 1.3 : size >= 22 ? 1.5 : size >= 17 ? 2 : 2.2);
export function Tx({ style, children, maxFontSizeMultiplier: most, ...rest }) {
  const { fontSize, lineHeight } = StyleSheet.flatten(style) || {};
  const upTo = most || (fontSize ? grows(fontSize) : 2);
  // a browser has no Larger Text: a preview of it draws the words as iOS would
  const by = previewLooks.text && fontSize ? Math.min(previewLooks.text, upTo) : 0;
  const own = by ? [style, { fontSize: fontSize * by }, lineHeight ? { lineHeight: lineHeight * by } : null] : style;
  // nor does it make words smaller to fit their room: a preview says which would be, and to what, so what iOS would cut is told from them (tools/preview.mjs)
  if (by && rest.adjustsFontSizeToFit) rest.dataSet = { least: rest.minimumFontScale };
  if (useContext(Within)) return <Text {...rest} {...(fontSize || most ? { maxFontSizeMultiplier: upTo } : null)} style={own}>{children}</Text>;
  return <Within.Provider value><Text maxFontSizeMultiplier={upTo} {...rest} style={own}>{children}</Text></Within.Provider>;
}
// Words on one line, made smaller before they are cut.
export const oneLine = (least = 0.6) => ({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: least });

const press = ({ pressed }) => ({ opacity: pressed && !liquidGlass ? 0.7 : 1 });

// The page's one main button. plain: another beside it, not in lime. disabled: not in lime either, its words faint; whole all the same, as it floats over the page.
export function Go({ title, icon: Picture, onPress, disabled, style, size = 56, plain }) {
  const C = useColours();
  const ink = disabled ? C.faint : plain ? C.ink : C.onLime;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={(p) => [press(p), style]}>
      <Glass lime={!plain && !disabled} interactive={!disabled} style={{ height: size, borderRadius: size / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 14 }}>
        {Picture ? <Picture size={23} color={ink} /> : null}
        <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.25} style={{ color: ink, fontSize: 18, fontWeight: '600', letterSpacing: -0.3, flexShrink: 1 }}>{title}</Tx>
      </Glass>
    </Pressable>
  );
}

/* A small round one, a picture alone. gone: whether it has melted away, for one that comes and goes. over: iOS's own button, lying over
   it to take the touch (speaker.js). lime: the step that starts something, as The Tennis Broker's New Session is: one on a page at most. */
export function Round({ icon: Picture, label, onPress, style, picture, gone, over, lime }) {
  const C = useColours();
  const there = useRef(new Animated.Value(gone ? 0 : 1)).current;
  useEffect(() => { Animated.timing(there, { toValue: gone ? 0 : 1, duration: gone ? 350 : 180, useNativeDriver: Platform.OS !== 'web' }).start(); }, [!!gone]);
  const inside = <Glass gone={gone} lime={lime} style={s.round}><Animated.View style={{ opacity: there }}><Picture size={24} color={lime ? C.onLime : C.ink} {...picture} /></Animated.View></Glass>;
  if (over) {
    return (
      <View accessibilityElementsHidden={!!gone} importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'} style={[{ pointerEvents: gone ? 'none' : 'auto' }, style]}>
        {liquidGlass ? inside : <Animated.View style={{ opacity: there }}>{inside}</Animated.View>}
        {over}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityElementsHidden={!!gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
      onPress={onPress}
      hitSlop={5}
      style={(p) => [press(p), { pointerEvents: gone ? 'none' : 'auto' }, style]}
    >
      {liquidGlass ? inside : <Animated.View style={{ opacity: there }}>{inside}</Animated.View>}
    </Pressable>
  );
}

/* One of a few: options as [value, words]. The one chosen lies on a light capsule, which goes to another as it is touched, as iOS's own
   segments do. Where the choice puts another page in this one's place (a reel's, a picture's, a report's, each with the same three over
   it), the capsule there comes from where it was here. */
const AROUND = 4; // from the control's edge to the capsule
const lay = {}; // by what it is a choice of: where the capsule was as another was touched, and when
export function Choice({ options, value, onChange, label, style }) {
  const C = useColours();
  const reduce = useReduceMotion();
  const [w, setW] = useState(0);
  const n = options.length;
  const i = options.findIndex(([v]) => v === value);
  const kept = useRef(null);
  if (!kept.current) {
    const before = lay[label];
    kept.current = new Animated.Value(before && before.n === n && Date.now() - before.at < 700 ? before.i : i);
  }
  const at = kept.current;
  useEffect(() => {
    if (i < 0) return;
    if (reduce) at.setValue(i); else Animated.spring(at, { toValue: i, speed: 20, bounciness: 4, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [i, n, reduce]);
  const each = Math.max(0, w - 2 * AROUND) / n;
  const under = { backgroundColor: C.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 21, 18, 0.09)' };
  return (
    <Glass interactive={false} style={[s.choice, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <View style={s.across} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && i >= 0 ? <Animated.View style={[s.chosen, under, { width: each, transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [0, each] }) }] }]} /> : null}
        {options.map(([v, words]) => {
          const on = v === value;
          return (
            <Pressable key={v} hitSlop={{ top: AROUND, bottom: AROUND }} accessibilityRole="radio" accessibilityLabel={words} accessibilityState={{ selected: on, checked: on }} onPress={() => { if (!on) tick(); lay[label] = { i, n, at: Date.now() }; onChange(v); }} style={[s.one, on && !w && under]}>
              <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.15} style={{ color: C.ink, fontSize: 16, fontWeight: on ? '600' : '500', letterSpacing: -0.2 }}>{words}</Tx>
            </Pressable>
          );
        })}
      </View>
    </Glass>
  );
}

/* A part of a page: what it is, small, over its rows; and a sentence under them where one is needed. */
// under: in a footer's place, where it is more than words
export function Section({ title, footer, under, children, style }) {
  const T = useType();
  return (
    <View style={style}>
      {title ? <Tx style={[T.soft, s.sectionTitle]} accessibilityRole="header">{title}</Tx> : null}
      {children}
      {footer ? <Tx style={[T.foot, s.sectionFoot]}>{footer}</Tx> : null}
      {under ? <View style={s.sectionFoot}>{under}</View> : null}
    </View>
  );
}

// inset: between rows, from where their words start
export function Rule({ inset }) {
  const C = useColours();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginLeft: inset ? SIDE : 0 }} />;
}
// Rows on their panel, a hairline between them.
export function Rows({ children }) {
  const all = React.Children.toArray(children).filter(Boolean);
  return all.length ? <Panel>{all.map((child, i) => <React.Fragment key={child.key || i}>{i ? <Rule inset /> : null}{child}</React.Fragment>)}</Panel> : null;
}
// A player's initial, in their side's colour once they are on one: 0 yours, 1 the other's.
export function Disc({ name, side = null, size = 36 }) {
  const C = useColours();
  const letter = Math.round(size * 0.44);
  const on = side === 0 ? [C.you, C.dark ? C.onLime : '#FFFFFF'] : side === 1 ? [C.ink, C.dark ? C.onLime : '#FFFFFF'] : [C.fill, C.ink];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on[0], alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Tx maxFontSizeMultiplier={1} style={{ color: on[1], fontSize: letter, lineHeight: Math.round(letter * 1.27), fontWeight: '600' }}>{Array.from(name)[0].toUpperCase()}</Tx>
    </View>
  );
}
// Figures side by side, each over what it is: [[figure, words], …].
export function Figures({ of, close }) {
  const T = useType();
  const C = useColours();
  return (
    <View style={[s.figures, close && { gap: 10 }]} accessible accessibilityLabel={of.map(([v, words]) => `${words}: ${v}`).join(', ')}>
      {of.map(([v, words], i) => (
        <View key={words} style={[s.figure, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: C.line, paddingLeft: close ? 10 : 16 }]}>
          <Tx {...oneLine(0.6)} maxFontSizeMultiplier={1.2} style={[T.num, s.big, close && s.less, { color: i === 1 && !close ? C.you : C.ink }]}>{v}</Tx>
          <Tx {...oneLine(0.7)} maxFontSizeMultiplier={1.2} style={T.foot}>{words}</Tx>
        </View>
      ))}
    </View>
  );
}

/* A row: its name, something under it, and at its end a value, a tick, or a chevron where it opens something. ticked: one
   of a list to tick; expanded: whether what it opens under itself is shown; actions and onAction are VoiceOver's (a row that is swiped has Delete there too). Under a finger it is grey, as iOS's
   own rows are, and The Tennis Broker's. */
export function Row({ title, detail, value, right, onPress, opens, danger, step, ticked, disabled, label, actions, onAction, left, picked, expanded }) {
  const C = useColours();
  const T = useType();
  const big = useBig();
  const ink = danger ? C.danger : step ? C.you : C.ink;
  // a long name keeps the row's width, and what is said of it goes under it: beside it, the name would be broken inside a word
  const long = typeof title === 'string' && typeof value === 'string' && title.length > 20 && value.length > 6;
  const inside = (
    <>
      {left || null}
      <View style={s.words}>
        <Tx style={[T.body, { color: ink }, (step || picked) && s.step]}>{title}</Tx>
        {detail ? <Tx style={T.soft}>{detail}</Tx> : null}
        {(big || long) && value != null ? <Tx style={[big ? T.body : T.soft, T.num, { color: C.soft }]}>{value}</Tx> : null}
      </View>
      {!big && !long && value != null ? <Tx style={[T.body, T.num, s.value, { color: C.soft }]}>{value}</Tx> : null}
      {right || null}
      {ticked == null ? null : <View style={s.tick}>{ticked ? <TickIcon size={20} color={C.you} /> : null}</View>}
      {opens ? <Chevron dir="right" size={16} color={C.faint} /> : null}
    </>
  );
  if (!onPress) return <View style={s.row} accessible={!right} accessibilityLabel={right ? undefined : label || (value != null ? `${title}, ${value}` : undefined)}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole={ticked == null ? 'button' : 'checkbox'}
      accessibilityLabel={label || (value != null ? `${title}, ${value}` : title)}
      accessibilityState={{ disabled: !!disabled, ...(ticked == null ? null : { checked: !!ticked }), ...(expanded == null ? null : { expanded: !!expanded }) }}
      accessibilityActions={actions}
      onAccessibilityAction={actions && onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      disabled={disabled}
      onPress={ticked == null ? onPress : () => { tick(); onPress(); }}
      style={({ pressed }) => [s.row, (picked || pressed) && { backgroundColor: C.fill }, disabled && { opacity: 0.4 }]}
    >
      {inside}
    </Pressable>
  );
}

// From iOS 26 a switch is 28 points tall, drawn at the top of the 34 React Native gives it: held to its own height, it stands level
// with its words.
const SWITCH = Platform.OS === 'ios' && parseInt(Platform.Version, 10) >= 26 ? { height: 28 } : null;
export function SwitchRow({ title, detail, value, onChange, disabled }) {
  const C = useColours();
  const T = useType();
  return (
    <View style={s.row}>
      <View style={s.words}><Tx style={T.body}>{title}</Tx>{detail ? <Tx style={T.soft}>{detail}</Tx> : null}</View>
      <View style={SWITCH}><Switch accessibilityLabel={title} disabled={!!disabled} value={value} onValueChange={onChange} trackColor={{ false: C.fill, true: C.dark ? '#7F9422' : C.you }} ios_backgroundColor={C.fill} {...(Platform.OS === 'ios' ? null : { thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' })} /></View>
    </View>
  );
}

// About how wide a figure is at 19 points, semibold and set a little tight: digits are all one width.
const figureWide = (v) => [...v].reduce((n, c) => n + (c === ' ' ? 4.5 : /\d/.test(c) ? 11.6 : c === 'f' ? 6.5 : c === '%' ? 16 : 11) - 0.6, 0);
/* A figure for both sides, yours first and in your colour, with the bar they share. tight: where there is little room across, what it is stands over it. */
export function Compared({ title, values, share, names, tight: narrow }) {
  const big = useBig();
  const T = useType();
  const b = useB();
  const { view, line } = useDrawn(true, { takes: 760 }); // each side's bar goes to the other from its own end
  const said = values.map((v) => (v === '–' ? 'not recorded' : v));
  /* "8 of 10" either side of a long one: a little smaller, and each as wide as its own figure rather than half of what the title
     leaves, so that both are whole ("13 of 14" beside "7 of 12" was cut in the closed Duo's column, a little narrower than an
     iPhone). Where even that has no room, as measured, the title goes above them, as it does where the page is tight. */
  const long = !narrow && !big && title.length > 16 && values.some((v) => v.length > 6);
  const [room, setRoom] = useState(0);
  const larger = Math.min(1.2, useLarger());
  /* Any other has half of what its title leaves, and Larger Text leaves less: "100%" had room for its first two digits. It may be
     made four fifths of its size; where that is still too much, the title goes above. */
  const figures = long ? values.reduce((n, v) => n + figureWide(v), 0) : 2 * 0.8 * (23 / 19) * Math.max(...values.map(figureWide));
  const need = (figures + title.length * 8.3 + 16) * larger;
  const measured = long || (!narrow && !big && larger > 1);
  const tight = narrow || big || (measured && room > 0 && need > room - 2 * SIDE);
  const less = long && !tight ? { fontSize: 19, letterSpacing: -0.6, flexBasis: 'auto', flexShrink: 0 } : null;
  return (
    <View style={b.box} accessible accessibilityLabel={`${title}: ${names[0]} ${said[0]}, ${names[1]} ${said[1]}`} onLayout={measured ? (e) => setRoom(e.nativeEvent.layout.width) : undefined}>
      {tight ? <Tx {...(big ? null : oneLine(0.75))} maxFontSizeMultiplier={big ? 1.8 : 1.2} style={[T.foot, b.over]}>{title}</Tx> : null}
      <View style={b.line}>
        <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[b.value, T.num, b.you, less]}>{values[0]}</Tx>
        {tight ? null : <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={T.soft}>{title}</Tx>}
        <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[b.value, T.num, b.right, less]}>{values[1]}</Tx>
      </View>
      <View ref={view} collapsable={false} style={b.bars}>
        <Animated.View style={[b.bar, b.first, { flex: Math.max(0.001, share[0]), transform: [{ scaleX: line }] }]} />
        <Animated.View style={[b.bar, b.second, { flex: Math.max(0.001, share[1]), transform: [{ scaleX: line }] }]} />
      </View>
    </View>
  );
}
const useB = themed((C) => StyleSheet.create({
  box: { paddingHorizontal: SIDE, paddingTop: 13, paddingBottom: 14, gap: 9 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  value: { flex: 1, color: C.ink, fontSize: 23, lineHeight: 28, fontWeight: '600', letterSpacing: -0.5 },
  you: { color: C.you },
  right: { textAlign: 'right' },
  over: { textAlign: 'center', marginBottom: -7 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { height: 4, borderRadius: 2 },
  first: { backgroundColor: C.you, transformOrigin: 'left' },
  second: { backgroundColor: C.faint, opacity: 0.6, transformOrigin: 'right' },
}));

// The tennis ball: who serves.
export function Ball({ size = 12, style }) {
  const C = useColours();
  return <View style={[{ width: size + 4, height: size + 4, borderRadius: size, backgroundColor: C.lime, borderWidth: 2, borderColor: C.ring }, style]} />;
}

const s = StyleSheet.create({
  figures: { flexDirection: 'row', gap: 16 },
  figure: { flex: 1, gap: 2 },
  big: { fontSize: 27, lineHeight: 33, fontWeight: '600', letterSpacing: -0.8 },
  less: { fontSize: 24, lineHeight: 29 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  choice: { height: 48, borderRadius: 24 },
  across: { flex: 1, flexDirection: 'row', padding: AROUND },
  chosen: { position: 'absolute', left: AROUND, top: AROUND, bottom: AROUND, borderRadius: 20, pointerEvents: 'none' },
  one: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  sectionTitle: { marginBottom: 9, marginLeft: SIDE, fontWeight: '500' },
  sectionFoot: { marginTop: 9, marginHorizontal: SIDE },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: SIDE },
  words: { flex: 1, gap: 3 },
  step: { fontWeight: '500' },
  value: { flexShrink: 1, maxWidth: '62%', textAlign: 'right' },
  tick: { width: 22, alignItems: 'center' },
});
