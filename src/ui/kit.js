/* The pieces every screen is made of, one look for each kind of control, as The Tennis Broker's (ui/theme.js says
   where the colours come from): light or dark as the iPhone is, readable outdoors, one size for each kind of control
   so things line up.

   Sizes: a page's main buttons are 56 points tall (as TTB's), buttons beside the camera's picture 50, inside cards
   and in the camera's bar 44, a list row at least 52, the segmented control 36; in the strip down the side of a
   closed, upright iPhone Duo, a page's main button is a disc of 60 and its other ways on discs of 48; a field to type
   in sits in a row of 52. Nothing else is invented on a screen. */
import React from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Glass, liquidGlass } from './glass';
import { BRAND, RADIUS, themed, useColours, useType } from './theme';

export { useReduceMotion } from './theme';

export const SIZE = { foot: 56, button: 50, control: 44, row: 52, segmented: 36, radius: RADIUS.card, disc: 48, discMain: 60 };

// Words: never more than a third larger than drawn, so a row keeps its shape with Larger Text on.
export function Tx({ style, children, ...rest }) {
  return <Text maxFontSizeMultiplier={1.3} {...rest} style={style}>{children}</Text>;
}

// The colour of a value by what it says: good (green), warn (amber), bad (red), or plain.
export const toneColour = (C, tone) => (tone === 'good' ? C.greenInk : tone === 'warn' ? C.warn : tone === 'bad' ? C.dangerInk : C.dim);

const BUTTON = {
  primary: (C) => ({ bg: C.green, ink: C.onGreen }),
  secondary: (C) => ({ bg: C.tint, ink: C.greenInk }),
  stop: (C) => ({ bg: C.danger, ink: '#FFFFFF' }),
  plain: (C) => ({ bg: 'transparent', ink: C.greenInk }),
};

/* A button. kind: 'primary' (the screen's one main step, the app's green), 'secondary' (the green's tint, green
   words), 'stop' (red: Stop, Stop Sharing), 'plain' (words only), 'glass' (a second way on beside the main one at a
   page's foot, over the page). size: 'foot' (56: a page's foot), 'page' (50: beside the camera's picture) or 'card'
   (44: inside a card, and the camera's bar). */
export function Button({ title, onPress, kind = 'secondary', size = 'page', disabled, busy, icon, label, style, grow }) {
  const C = useColours();
  const s = useS();
  const h = size === 'foot' ? SIZE.foot : size === 'page' ? SIZE.button : SIZE.control;
  const look = (BUTTON[kind] || BUTTON.secondary)(C);
  const ink = kind === 'glass' ? C.greenInk : look.ink;
  const words = (
    <>
      {icon ? React.cloneElement(icon, { color: ink }) : null}
      <Tx numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[s.buttonText, size === 'foot' && s.buttonTextFoot, size === 'card' && s.buttonTextCard, { color: ink }]}>{title}</Tx>
    </>
  );
  const shape = { height: h, borderRadius: h / 2 };
  const a11y = { accessibilityRole: 'button', accessibilityLabel: label || title, accessibilityState: { disabled: !!disabled, busy: !!busy } };
  if (kind === 'glass') {
    return (
      <Pressable {...a11y} disabled={disabled} onPress={onPress} style={({ pressed }) => [shape, grow && s.grow, { opacity: disabled ? 0.45 : pressed && !liquidGlass ? 0.7 : 1 }, style]}>
        <Glass style={[s.button, shape]} interactive={!disabled}>{words}</Glass>
      </Pressable>
    );
  }
  // the page's main step floats a little off the page, as TTB's does; on the dark it would not show
  const lift = kind === 'primary' && size === 'foot' && !C.dark && !disabled ? s.lift : null;
  return (
    <Pressable
      {...a11y}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, shape, { backgroundColor: look.bg, opacity: disabled ? 0.45 : pressed ? 0.78 : 1 }, lift, grow && s.grow, style]}
    >
      {words}
    </Pressable>
  );
}

// One choice of a few, on a single line whatever the width: equal shares of the width it is given, or with snug
// each as wide as its own words (for a row it shares with other things). The one chosen is always the app's green
// with white words, wherever it is (TTB's rule).
export function Segmented({ options, value, onChange, label, snug }) {
  const s = useS();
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

// A group, as iOS's grouped lists draw one: a small heading, rows in a rounded card, and a sentence under it.
export function Group({ title, footer, children, style }) {
  const T = useType();
  const s = useS();
  return (
    <View style={style}>
      {title ? <Tx style={[T.group, s.groupTitle]} accessibilityRole="header">{title}</Tx> : null}
      <View style={s.list}>{children}</View>
      {typeof footer === 'string' ? <Tx style={[T.foot, s.groupFoot]}>{footer}</Tx> : footer ? <View style={s.groupFoot}>{footer}</View> : null}
    </View>
  );
}

// A card of content (list: the rounder card of a grouped list's rows).
export function Card({ children, style, list }) {
  const s = useS();
  return <View style={[list ? s.list : s.card, style]}>{children}</View>;
}

export function Divider() {
  const s = useS();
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

/* A row: a picture where it has one (icon: one of icons.js's, drawn in the app's green), its name, and on the right
   a value (coloured by tone), a control, or a chevron when it opens something. With onPress the whole row is the
   button (tint: green words, a step on; danger: red words, a step that ends or removes something); selected (true or
   false) is for a row that is one of a list to choose from, and marks the one chosen. actions are VoiceOver's actions
   on the row ([{ name, label }], e.g. Delete for a row that is swiped to delete: ui/swipeRow.js), each done by
   onAction(name). */
export function Row({ title, detail, value, tone, right, onPress, tint, danger, chevron, label, disabled, selected, actions, onAction, icon: Picture }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const inside = (
    <>
      {Picture ? <View style={s.rowIcon}><Picture size={22} color={danger ? C.dangerInk : C.greenInk} /></View> : null}
      <View style={s.rowText}>
        <Tx style={[T.body, tint && { color: C.greenInk }, danger && { color: C.dangerInk }]}>{title}</Tx>
        {detail ? <Tx style={s.rowDetail}>{detail}</Tx> : null}
      </View>
      {value != null ? <Tx style={[s.rowValue, T.num, { color: toneColour(C, tone) }]}>{value}</Tx> : null}
      {right || null}
      {chevron || null}
    </>
  );
  if (!onPress) {
    // read as one thing, unless it holds a control of its own (Apple's speaker button), which must stay reachable
    return <View style={[s.row, disabled && s.off]} accessible={!right} accessibilityLabel={right ? undefined : label || (value != null ? `${title}, ${value}` : undefined)}>{inside}</View>;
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
      style={({ pressed }) => [s.row, selected && s.rowChosen, pressed && s.rowPressed, disabled && s.off]}
    >
      {inside}
    </Pressable>
  );
}

export function SwitchRow({ title, detail, value, onChange }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  return (
    <View style={s.row}>
      <View style={s.rowText}>
        <Tx style={T.body}>{title}</Tx>
        {detail ? <Tx style={s.rowDetail}>{detail}</Tx> : null}
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: C.dark ? C.raised : '#DCE2D6', true: BRAND.green }}
        {...(Platform.OS === 'ios' ? null : { thumbColor: '#FFFFFF' })}
        ios_backgroundColor={C.dark ? C.raised : '#DCE2D6'}
      />
    </View>
  );
}

/* A field to type a few words in (a first name), drawn as a row's value is: no box, the words in the row's own size.
   It takes what a TextInput takes. */
export function Field({ style, ...rest }) {
  const C = useColours();
  const s = useS();
  return (
    <TextInput
      placeholderTextColor={C.dim}
      selectionColor={C.green}
      keyboardAppearance={C.dark ? 'dark' : 'light'}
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
  const T = useType();
  const s = useS();
  return (
    <View style={s.row}>
      <Tx style={[T.body, s.fieldName]} numberOfLines={1}>{title}</Tx>
      <View style={s.fields}>{children}</View>
    </View>
  );
}

/* Where you are in the four steps of setting up, as TTB's journeys show theirs: a circle for each, on a line, a
   step done green with a tick, the one you are on lime with its number, those to come outlined. small: in the line
   over a camera step's words. */
export function Steps({ step, name, small }) {
  const C = useColours();
  const s = useS();
  const d = small ? 16 : 22;
  return (
    <View style={s.steps} accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of 4${name ? `, ${name}` : ''}`}>
      {[1, 2, 3, 4].map((n) => {
        const done = n < step;
        const at = n === step;
        return (
          <React.Fragment key={n}>
            {n > 1 ? <View style={[s.stepLine, { width: small ? 8 : 12, backgroundColor: n <= step ? C.green : C.line }]} /> : null}
            <View style={[s.stepDot, { width: d, height: d, borderRadius: d / 2 }, done ? s.stepDone : at ? s.stepAt : s.stepToCome]}>
              {done ? <StepTick size={d} /> : <Tx style={[s.stepN, { fontSize: small ? 10 : 12, color: at ? BRAND.limeInk : C.dim }]} maxFontSizeMultiplier={1}>{`${n}`}</Tx>}
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

// a tick drawn with two strokes, in a step done (no picture needed, so no symbol and no drawing)
function StepTick({ size }) {
  const w = Math.max(1.5, size / 11);
  return (
    <View style={{ width: size * 0.46, height: size * 0.26, borderLeftWidth: w, borderBottomWidth: w, borderColor: '#FFFFFF', transform: [{ rotate: '-45deg' }], marginTop: -size * 0.08 }} />
  );
}

/* A round control of 44. look: 'glass' (it floats over content: the way back, the controls over the camera; Apple's
   Liquid Glass where the iPhone has it, which answers a finger itself, so it doesn't dim), 'tint' (inside a page: the
   green's tint), 'danger' (red's tint, for the trash), 'lime' (on a feature card's green). glass is look 'glass'. */
export function RoundButton({ onPress, label, children, glass, look = glass ? 'glass' : 'tint', style, disabled }) {
  const s = useS();
  if (look === 'glass') {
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
        <Glass style={s.round} interactive={!disabled}>{children}</Glass>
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
      style={({ pressed }) => [s.round, look === 'danger' ? s.roundDanger : look === 'lime' ? s.roundLime : s.roundTint, { opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }, style]}
    >
      {children}
    </Pressable>
  );
}

/* A disc with its name under it: one of a page's buttons where they live in the strip down the side of the screen
   (layout.js). main is the page's one main step, the app's green and larger; the others are glass (ui/glass.js), with
   danger (one that deletes) its name in red under it, as its picture is. The disc and its name are one button. The
   name is never cut short: it takes a second line where it needs one, and grows only a little with Larger Text, as
   the strip has no width to give it. */
export function DiscButton({ title, onPress, main, children, label, hint, disabled, compact, danger }) {
  const s = useS();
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
      {main ? <View style={[shape, s.discMain]}>{children}</View> : <Glass style={shape} interactive={!disabled}>{children}</Glass>}
      <Tx style={[s.discName, main && s.discNameMain, danger && s.discNameDanger]} maxFontSizeMultiplier={1.1}>{title}</Tx>
    </Pressable>
  );
}

const useS = themed((C) => StyleSheet.create({
  grow: { flex: 1 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
  lift: { boxShadow: '0 8px 20px rgba(47, 107, 79, 0.28)' },
  buttonText: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  buttonTextFoot: { fontSize: 18 },
  buttonTextCard: { fontSize: 16 },
  seg: { flexDirection: 'row', height: SIZE.segmented, borderRadius: 10, backgroundColor: C.raised, padding: 2 },
  segItem: { flex: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segSnug: { borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  segOn: { backgroundColor: BRAND.green, boxShadow: '0 1px 3px rgba(15, 21, 18, 0.12)' },
  segText: { color: C.ink, fontSize: 14, fontWeight: '400' },
  segTextOn: { color: '#FFFFFF', fontWeight: '600' },
  groupTitle: { marginLeft: 16, marginBottom: 6 },
  groupFoot: { marginHorizontal: 16, marginTop: 7, gap: 4 },
  list: { backgroundColor: C.card, borderRadius: RADIUS.list, overflow: 'hidden' },
  card: { backgroundColor: C.card, borderRadius: RADIUS.card, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: C.dark ? C.edge : 'rgba(22, 35, 29, 0.14)', marginLeft: 16 },
  row: { minHeight: SIZE.row, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  rowPressed: { backgroundColor: C.raised },
  rowChosen: { backgroundColor: C.tint },
  rowIcon: { width: 28, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowDetail: { color: C.dim, fontSize: 14, lineHeight: 19 },
  rowValue: { flexShrink: 1, textAlign: 'right', maxWidth: '60%', fontSize: 17, lineHeight: 22 },
  off: { opacity: 0.45 },
  field: { flex: 1, minWidth: 0, minHeight: 28, paddingVertical: 4, paddingHorizontal: 0, color: C.ink, fontSize: 17 },
  fieldName: { width: 76 },
  fields: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  steps: { flexDirection: 'row', alignItems: 'center' },
  stepLine: { height: 2, borderRadius: 1, marginHorizontal: 3 },
  stepDot: { alignItems: 'center', justifyContent: 'center' },
  stepDone: { backgroundColor: BRAND.green },
  stepAt: { backgroundColor: BRAND.lime },
  stepToCome: { borderWidth: 1.5, borderColor: C.dark ? '#3A4A42' : '#C9D2C4' },
  stepN: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  round: { width: SIZE.control, height: SIZE.control, borderRadius: SIZE.control / 2, alignItems: 'center', justifyContent: 'center' },
  roundTint: { backgroundColor: C.tint },
  roundDanger: { backgroundColor: C.dangerTint },
  roundLime: { backgroundColor: 'rgba(215, 242, 74, 0.16)' },
  discButton: { alignSelf: 'stretch', alignItems: 'center', gap: 6 },
  disc: { alignItems: 'center', justifyContent: 'center' },
  discMain: { backgroundColor: BRAND.green, ...(C.dark ? null : { boxShadow: '0 6px 16px rgba(47, 107, 79, 0.3)' }) },
  discName: { alignSelf: 'stretch', textAlign: 'center', color: C.dim, fontSize: 11, lineHeight: 14, fontWeight: '600' },
  discNameMain: { color: C.ink, fontSize: 12, lineHeight: 16 },
  discNameDanger: { color: C.dangerInk },
}));
