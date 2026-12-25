/* What every page is made of: words, rows with a hairline between them, and the few things to press. Buttons are glass and
   float; the rows of a page are plain and are pressed whole. The least there is to press is 44 points. */
import React, { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Glass, liquidGlass } from './glass';
import { Chevron, TickIcon } from './icons';
import { themed, useColours, useType } from './theme';

export { useReduceMotion } from './theme';

// Words grow with Larger Text by up to two fifths, which every row has room for.
export function Tx({ style, children, ...rest }) {
  return <Text maxFontSizeMultiplier={1.4} {...rest} style={style}>{children}</Text>;
}
// Words on one line, made smaller before they are cut.
export const oneLine = (least = 0.6) => ({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: least });

const press = (disabled) => ({ pressed }) => ({ opacity: disabled ? 0.4 : pressed && !liquidGlass ? 0.7 : 1 });

// The page's one main button.
export function Go({ title, icon: Picture, onPress, disabled, style, size = 56 }) {
  const C = useColours();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={(p) => [press(disabled)(p), style]}>
      <Glass lime interactive={!disabled} style={{ height: size, borderRadius: size / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 22 }}>
        {Picture ? <Picture size={23} color={C.onLime} /> : null}
        <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.25} style={{ color: C.onLime, fontSize: 18, fontWeight: '600', letterSpacing: -0.3, flexShrink: 1 }}>{title}</Tx>
      </Glass>
    </Pressable>
  );
}

// A small round one, a picture alone. gone: whether it has melted away, for one that comes and goes.
export function Round({ icon: Picture, label, onPress, style, picture, gone }) {
  const C = useColours();
  const there = useRef(new Animated.Value(gone ? 0 : 1)).current;
  useEffect(() => { Animated.timing(there, { toValue: gone ? 0 : 1, duration: gone ? 350 : 180, useNativeDriver: Platform.OS !== 'web' }).start(); }, [!!gone]);
  const inside = <Glass gone={gone} style={s.round}><Animated.View style={{ opacity: there }}><Picture size={24} color={C.ink} {...picture} /></Animated.View></Glass>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityElementsHidden={!!gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
      onPress={onPress}
      hitSlop={5}
      style={(p) => [press()(p), { pointerEvents: gone ? 'none' : 'auto' }, style]}
    >
      {liquidGlass ? inside : <Animated.View style={{ opacity: there }}>{inside}</Animated.View>}
    </Pressable>
  );
}

// One of a few: options as [value, words].
export function Choice({ options, value, onChange, label, style }) {
  const C = useColours();
  return (
    <Glass interactive={false} style={[s.choice, style]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([v, words]) => {
        const on = v === value;
        return (
          <Pressable key={v} accessibilityRole="radio" accessibilityLabel={words} accessibilityState={{ selected: on, checked: on }} onPress={() => onChange(v)} style={[s.one, on && { backgroundColor: C.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 21, 18, 0.09)' }]}>
            <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.15} style={{ color: C.ink, fontSize: 16, fontWeight: on ? '600' : '500', letterSpacing: -0.2 }}>{words}</Tx>
          </Pressable>
        );
      })}
    </Glass>
  );
}

/* A part of a page: what it is, small, over its rows; and a sentence under them where one is needed. */
export function Section({ title, footer, children, style }) {
  const T = useType();
  return (
    <View style={style}>
      {title ? <Tx style={[T.soft, s.sectionTitle]} accessibilityRole="header">{title}</Tx> : null}
      {children}
      {footer ? <Tx style={[T.foot, s.sectionFoot]}>{footer}</Tx> : null}
    </View>
  );
}

export function Rule() {
  const C = useColours();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.line }} />;
}
// Rows with a hairline over each.
export function Rows({ children }) {
  return React.Children.toArray(children).filter(Boolean).map((child, i) => <React.Fragment key={child.key || i}><Rule />{child}</React.Fragment>);
}

/* A row: its name, something under it, and at its end a value, a tick, or a chevron where it opens something. ticked: one
   of a list to tick; actions and onAction are VoiceOver's (a row that is swiped has Delete there too). */
export function Row({ title, detail, value, right, onPress, opens, danger, step, ticked, disabled, label, actions, onAction, big }) {
  const C = useColours();
  const T = useType();
  const ink = danger ? C.danger : step ? C.you : C.ink;
  const inside = (
    <>
      <View style={s.words}>
        <Tx style={[big ? T.name : T.body, { color: ink }, step && s.step]}>{title}</Tx>
        {detail ? <Tx style={T.soft}>{detail}</Tx> : null}
      </View>
      {value != null ? <Tx style={[T.body, T.num, s.value, { color: C.soft }]}>{value}</Tx> : null}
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
      accessibilityState={{ disabled: !!disabled, ...(ticked == null ? null : { checked: !!ticked }) }}
      accessibilityActions={actions}
      onAccessibilityAction={actions && onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.row, { opacity: disabled ? 0.4 : pressed ? 0.5 : 1 }]}
    >
      {inside}
    </Pressable>
  );
}

export function SwitchRow({ title, detail, value, onChange }) {
  const C = useColours();
  const T = useType();
  return (
    <View style={s.row}>
      <View style={s.words}><Tx style={T.body}>{title}</Tx>{detail ? <Tx style={T.soft}>{detail}</Tx> : null}</View>
      <Switch accessibilityLabel={title} value={value} onValueChange={onChange} trackColor={{ false: C.fill, true: C.dark ? '#7F9422' : C.you }} ios_backgroundColor={C.fill} {...(Platform.OS === 'ios' ? null : { thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' })} />
    </View>
  );
}

/* A figure for both sides, yours first and in your colour, with the bar they share. tight: where there is little room across. */
export function Compared({ title, values, share, names, tight }) {
  const T = useType();
  const b = useB();
  const said = values.map((v) => (v === '–' ? 'not recorded' : v));
  return (
    <View style={b.box} accessible accessibilityLabel={`${title}: ${names[0]} ${said[0]}, ${names[1]} ${said[1]}`}>
      <View style={b.line}>
        <Tx numberOfLines={1} maxFontSizeMultiplier={1.2} style={[b.value, tight && b.tight, T.num, b.you]}>{values[0]}</Tx>
        <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[T.soft, tight && b.less]}>{title}</Tx>
        <Tx numberOfLines={1} maxFontSizeMultiplier={1.2} style={[b.value, tight && b.tight, T.num, b.right]}>{values[1]}</Tx>
      </View>
      <View style={b.bars}>
        <View style={[b.bar, b.first, { flex: Math.max(0.001, share[0]) }]} />
        <View style={[b.bar, b.second, { flex: Math.max(0.001, share[1]) }]} />
      </View>
    </View>
  );
}
const useB = themed((C) => StyleSheet.create({
  box: { paddingTop: 13, paddingBottom: 14, gap: 9 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  value: { flex: 1, color: C.ink, fontSize: 23, lineHeight: 28, fontWeight: '600', letterSpacing: -0.5 },
  you: { color: C.you },
  right: { textAlign: 'right' },
  tight: { fontSize: 19 },
  less: { fontSize: 13 },
  bars: { flexDirection: 'row', gap: 3 },
  bar: { height: 4, borderRadius: 2 },
  first: { backgroundColor: C.you },
  second: { backgroundColor: C.faint, opacity: 0.6 },
}));

// The tennis ball: who serves.
export function Ball({ size = 12, style }) {
  const C = useColours();
  return <View style={[{ width: size + 4, height: size + 4, borderRadius: size, backgroundColor: C.lime, borderWidth: 2, borderColor: C.ring }, style]} />;
}

const s = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  choice: { flexDirection: 'row', height: 48, borderRadius: 24, padding: 4 },
  one: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  sectionTitle: { marginBottom: 9, fontWeight: '500' },
  sectionFoot: { marginTop: 9 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  words: { flex: 1, gap: 3 },
  step: { fontWeight: '500' },
  value: { flexShrink: 1, maxWidth: '62%', textAlign: 'right' },
  tick: { width: 22, alignItems: 'center' },
});
