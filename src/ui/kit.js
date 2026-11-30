/* The look, and the few pieces every screen is made of: dark and calm, readable outdoors, one size for each kind of
   control so things line up.

   Sizes: a page's main buttons are 50 points tall, buttons inside cards and over the camera 44, a list row at least
   48, the segmented control 36; in the strip down the side of a closed, upright iPhone Duo, a page's main button is
   a disc of 60 and its other ways on discs of 48; a field to type in sits in a row of 48. Nothing else is invented
   on a screen. */
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Glass, liquidGlass } from './glass';

export const C = {
  bg: '#0A0D0B',
  stage: '#000000',
  card: '#171C19',
  raised: '#272D29',
  chosen: '#5B635E',
  line: 'rgba(255, 255, 255, 0.10)',
  edge: 'rgba(255, 255, 255, 0.16)',
  glass: 'rgba(24, 29, 26, 0.86)',
  disc: 'rgba(39, 45, 41, 0.92)',
  ink: '#FFFFFF',
  dim: '#A9B1AC',
  faint: '#737B76',
  cyan: '#64D2FF',
  go: '#30D158',
  goInk: '#03200E',
  stop: '#FF453A',
  warn: '#FFD60A',
  ball: '#DCF24B',
};

export const SIZE = { button: 50, control: 44, row: 48, segmented: 36, radius: 20, disc: 48, discMain: 60 };

// Words: never more than a third larger than drawn, so a row keeps its shape with Larger Text on.
export function Tx({ style, children, ...rest }) {
  return <Text maxFontSizeMultiplier={1.3} {...rest} style={style}>{children}</Text>;
}

export const T = StyleSheet.create({
  large: { color: C.ink, fontSize: 34, lineHeight: 41, fontWeight: '800', letterSpacing: 0.3 },
  title: { color: C.ink, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  head: { color: C.ink, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { color: C.ink, fontSize: 17, lineHeight: 22 },
  sub: { color: C.dim, fontSize: 15, lineHeight: 20 },
  foot: { color: C.dim, fontSize: 13, lineHeight: 18 },
  caps: { color: C.dim, fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.7, textTransform: 'uppercase' },
  num: { fontVariant: ['tabular-nums'] },
});

export const toneColour = (tone) => (tone === 'good' ? C.go : tone === 'warn' ? C.warn : tone === 'bad' ? C.stop : C.dim);

export function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setReduce(!!v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => setReduce(!!v));
    return () => { live = false; if (sub && sub.remove) sub.remove(); };
  }, []);
  return reduce;
}

/* A button. kind: 'primary' (the screen's one main step, green), 'secondary' (grey), 'stop' (red), 'plain' (words
   only). size: 'page' (50 points: a page's foot, a camera step's panel) or 'card' (44: inside a card). */
export function Button({ title, onPress, kind = 'secondary', size = 'page', disabled, busy, icon, label, style, grow }) {
  const bg = kind === 'primary' ? C.go : kind === 'stop' ? C.stop : kind === 'plain' ? 'transparent' : C.raised;
  const fg = kind === 'primary' ? C.goInk : kind === 'plain' ? C.go : C.ink;
  const h = size === 'page' ? SIZE.button : SIZE.control;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        { height: h, borderRadius: h / 2, backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
        grow && s.grow,
        style,
      ]}
    >
      {icon || null}
      <Tx numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.buttonText, size === 'card' && s.buttonTextCard, { color: fg }]}>{title}</Tx>
    </Pressable>
  );
}

// One choice of a few, on a single line whatever the width: equal shares of the width it is given, or with snug
// each as wide as its own words (for a row it shares with other things).
export function Segmented({ options, value, onChange, label, snug }) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(([v, text]) => {
        const on = v === value;
        return (
          <Pressable
            key={v}
            accessibilityRole="radio"
            accessibilityLabel={text}
            accessibilityState={{ selected: on, checked: on }}
            onPress={() => onChange(v)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[snug ? s.segSnug : s.segItem, on && s.segOn]}
          >
            <Tx numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.segText, on && s.segTextOn]}>{text}</Tx>
          </Pressable>
        );
      })}
    </View>
  );
}

// A group: a small heading, a card, and a sentence under it.
export function Group({ title, footer, children, style }) {
  return (
    <View style={style}>
      {title ? <Tx style={[T.caps, s.groupTitle]} accessibilityRole="header">{title}</Tx> : null}
      <View style={s.card}>{children}</View>
      {typeof footer === 'string' ? <Tx style={[T.foot, s.groupFoot]}>{footer}</Tx> : footer ? <View style={s.groupFoot}>{footer}</View> : null}
    </View>
  );
}

export function Card({ children, style }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Divider() {
  return <View style={s.divider} />;
}

// Rows of a card, with a hairline between each.
export function Rows({ children }) {
  const items = React.Children.toArray(children).filter(Boolean);
  return items.map((child, i) => (
    <React.Fragment key={child.key || i}>
      {i > 0 ? <Divider /> : null}
      {child}
    </React.Fragment>
  ));
}

/* A row: its name on the left, and on the right a value (coloured by tone), a control, or a chevron when it opens
   something. With onPress the whole row is the button (tint: green words, a step on; danger: red words, a step
   that ends or removes something); selected (true or false) is for a row that is one of a list to choose from, and
   marks the one chosen. actions are VoiceOver's actions on the row ([{ name, label }], e.g. Delete for a row that is
   swiped to delete: ui/swipeRow.js), each done by onAction(name). */
export function Row({ title, detail, value, tone, right, onPress, tint, danger, chevron, label, disabled, selected, actions, onAction }) {
  const inside = (
    <>
      <View style={s.rowText}>
        <Tx style={[T.body, tint && { color: C.go }, danger && { color: C.stop }, disabled && { color: C.faint }]}>{title}</Tx>
        {detail ? <Tx style={T.foot}>{detail}</Tx> : null}
      </View>
      {value != null ? <Tx style={[T.body, T.num, s.rowValue, { color: toneColour(tone) }]}>{value}</Tx> : null}
      {right || null}
      {chevron || null}
    </>
  );
  if (!onPress) {
    // read as one thing, unless it holds a control of its own (Apple's speaker button), which must stay reachable
    return <View style={s.row} accessible={!right} accessibilityLabel={right ? undefined : label || (value != null ? `${title}, ${value}` : undefined)}>{inside}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityState={selected == null ? { disabled: !!disabled } : { disabled: !!disabled, selected: !!selected }}
      accessibilityActions={actions}
      onAccessibilityAction={actions && onAction ? (e) => onAction(e.nativeEvent.actionName) : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.row, (pressed || selected) && s.rowPressed]}
    >
      {inside}
    </Pressable>
  );
}

export function SwitchRow({ title, detail, value, onChange }) {
  return (
    <View style={s.row}>
      <View style={s.rowText}>
        <Tx style={T.body}>{title}</Tx>
        {detail ? <Tx style={T.foot}>{detail}</Tx> : null}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: C.raised, true: C.go }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={C.raised}
      />
    </View>
  );
}

/* A field to type a few words in (a first name), drawn as a row's value is: no box, the words in the row's own size.
   It takes what a TextInput takes. */
export function Field({ style, ...rest }) {
  return (
    <TextInput
      placeholderTextColor={C.faint}
      selectionColor={C.go}
      keyboardAppearance="dark"
      autoCorrect={false}
      spellCheck={false}
      maxFontSizeMultiplier={1.3}
      {...rest}
      style={[s.field, style]}
    />
  );
}

// A row holding fields: its name on the left, and the fields (with anything between them) filling the rest.
export function FieldRow({ title, children }) {
  return (
    <View style={s.row}>
      <Tx style={[T.body, s.fieldName]} numberOfLines={1}>{title}</Tx>
      <View style={s.fields}>{children}</View>
    </View>
  );
}

// Where you are in the four steps of setting up.
export function Steps({ step, name, compact }) {
  return (
    <View style={s.steps} accessible accessibilityLabel={`Step ${step} of 4${name ? `, ${name}` : ''}`}>
      <View style={s.stepBars}>
        {[1, 2, 3, 4].map((n) => <View key={n} style={[s.stepBar, n <= step && s.stepBarOn]} />)}
      </View>
      {compact ? null : <Tx style={T.caps}>{`Step ${step} of 4`}</Tx>}
    </View>
  );
}

// A round control: the way back on a page, and the controls that float over the camera. With glass it is glass
// (ui/glass.js: Apple's Liquid Glass where the iPhone has it, which answers a finger itself, so it doesn't dim).
export function RoundButton({ onPress, label, children, glass, style, disabled }) {
  if (glass) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        hitSlop={4}
        style={({ pressed }) => [s.round, { opacity: disabled ? 0.45 : pressed && !liquidGlass ? 0.7 : 1 }, style]}
      >
        <Glass style={s.round} fallback={s.glass} interactive={!disabled}>{children}</Glass>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.round, s.roundSolid, { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

/* A disc with its name under it: one of a page's buttons where they live in the strip down the side of the screen
   (layout.js). main is the page's one main step, green and larger; the others are glass (ui/glass.js), with danger
   (one that deletes) its name in red under it, as its picture is. The disc and its name are one button. The name is
   never cut short: it takes a second line where it needs one, and grows only a little with Larger Text, as the strip
   has no width to give it. */
export function DiscButton({ title, onPress, main, children, label, hint, disabled, compact, danger }) {
  // compact: where the strip has more ways on than room, a disc of 44, the least a control is anywhere
  const d = main ? SIZE.discMain : compact ? SIZE.control : SIZE.disc;
  const shape = [s.disc, { width: d, height: d, borderRadius: d / 2 }];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label || title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.discButton, { opacity: disabled ? 0.45 : pressed && !(liquidGlass && !main) ? 0.7 : 1 }]}
    >
      {main ? <View style={[shape, s.discMain]}>{children}</View> : <Glass style={shape} fallback={s.discGlass} interactive={!disabled}>{children}</Glass>}
      <Tx style={[s.discName, main && s.discNameMain, danger && s.discNameDanger]} maxFontSizeMultiplier={1.1}>{title}</Tx>
    </Pressable>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  buttonText: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  buttonTextCard: { fontSize: 16 },
  seg: { flexDirection: 'row', height: SIZE.segmented, borderRadius: 10, backgroundColor: C.raised, padding: 2 },
  segItem: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segSnug: { borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  segOn: { backgroundColor: C.chosen },
  segText: { color: C.dim, fontSize: 15, fontWeight: '500' },
  segTextOn: { color: C.ink, fontWeight: '600' },
  groupTitle: { marginLeft: 16, marginBottom: 8 },
  groupFoot: { marginHorizontal: 16, marginTop: 8, gap: 4 },
  card: { backgroundColor: C.card, borderRadius: SIZE.radius, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.edge, marginLeft: 16 },
  row: { minHeight: SIZE.row, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowPressed: { backgroundColor: C.raised },
  rowText: { flex: 1, gap: 2 },
  rowValue: { flexShrink: 1, textAlign: 'right', maxWidth: '60%' },
  field: { flex: 1, minWidth: 0, minHeight: 28, paddingVertical: 4, paddingHorizontal: 0, color: C.ink, fontSize: 17 },
  fieldName: { width: 76 },
  fields: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBars: { flexDirection: 'row', gap: 4 },
  stepBar: { width: 14, height: 4, borderRadius: 2, backgroundColor: C.raised },
  stepBarOn: { backgroundColor: C.go },
  round: { width: SIZE.control, height: SIZE.control, borderRadius: SIZE.control / 2, alignItems: 'center', justifyContent: 'center' },
  roundSolid: { backgroundColor: C.card },
  glass: { backgroundColor: C.glass, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge },
  discButton: { alignSelf: 'stretch', alignItems: 'center', gap: 6 },
  disc: { alignItems: 'center', justifyContent: 'center' },
  discGlass: { backgroundColor: C.disc, borderWidth: StyleSheet.hairlineWidth, borderColor: C.edge },
  discMain: { backgroundColor: C.go },
  discName: { alignSelf: 'stretch', textAlign: 'center', color: C.dim, fontSize: 11, lineHeight: 14, fontWeight: '600' },
  discNameMain: { color: C.ink, fontSize: 12, lineHeight: 16 },
  discNameDanger: { color: C.stop },
});
