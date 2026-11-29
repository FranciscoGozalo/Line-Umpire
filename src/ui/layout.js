/* How a screen is laid out at whatever shape it has: an iPhone or an iPhone Duo, upright or on its side. Nothing here
   asks which device it is; only the window's size and its safe areas (the Dynamic Island, the Duo's system column,
   the Home indicator) decide.

   Two kinds of screen:
   - a page (Home, Speaker, Checks, Test Clips): a large title, cards that scroll, and its main button pinned at the
     foot; where the window is wide and low, the title and the button go in a column on the left and the cards on the
     right;
   - a camera step (Aim, Mark, Calling): the camera's picture as large as it can be with every corner in view, and a
     panel for the words and the buttons beside it or under it, whichever leaves the picture larger. */
import React, { createContext, useContext, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chevron } from './icons';
import { C, RoundButton, Steps, T, Tx } from './kit';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* The size everything is laid out to is the size the app's own view really has, measured as it is laid out. The
   window's size as React Native reports it can lag behind a turn (on the simulator it stayed sideways after the
   app had turned upright, and the first screen was drawn for a shape it didn't have); until the view has been
   measured, that report is the first guess. */
const Size = createContext(null);

export function Sized({ children }) {
  const [size, setSize] = useState(null);
  const measure = (e) => {
    const { width, height } = e.nativeEvent.layout;
    if (!(width > 0 && height > 0)) return;
    setSize((old) => (old && old.width === width && old.height === height ? old : { width, height }));
  };
  return (
    <View style={sized.fill} onLayout={measure}>
      <Size.Provider value={size}>{children}</Size.Provider>
    </View>
  );
}
const sized = StyleSheet.create({ fill: { flex: 1 } });

// The app's size, and the room inside its safe areas with an even margin all round.
export function useShape() {
  const reported = useWindowDimensions();
  const measured = useContext(Size);
  const { width: w, height: h } = measured || reported;
  const inset = useSafeAreaInsets();
  const gutter = w - inset.left - inset.right < 380 ? 16 : 20;
  const pad = {
    left: inset.left + gutter,
    right: inset.right + gutter,
    top: inset.top > 0 ? inset.top + 4 : 12,
    bottom: inset.bottom > 0 ? inset.bottom : 16,
  };
  const innerW = w - pad.left - pad.right;
  return { w, h, inset, pad, innerW, innerH: h - pad.top - pad.bottom, sideways: w > h, wide: w > h && innerW >= 680 };
}

/* Where the camera's picture and its panel go. aspect is the picture's width over its height. Returns the picture's
   box (stage), the panel's box, and whether the panel is at the side or below. */
export function stageFor(w, h, inset, aspect = 16 / 9) {
  const m = 12;
  const gap = 10;
  const x0 = inset.left + m;
  const y0 = inset.top > 0 ? inset.top + 4 : m;
  const W = w - x0 - inset.right - m;
  const H = h - y0 - (inset.bottom > 0 ? inset.bottom : m);
  const fit = (bw, bh) => { const pw = Math.max(0, Math.min(bw, bh * aspect)); return { w: pw, h: pw / aspect }; };

  const rail = clamp(W * 0.3, 204, 280);
  const side = fit(W - rail - gap, H);
  const panelMin = 142;
  const below = fit(W, H - panelMin - gap);

  if (side.w * side.h > below.w * below.h) {
    // the picture on the left, the panel down the right; spare width goes to the panel, then to the margins
    const pw = clamp(W - side.w - gap, rail, 340);
    const left = x0 + Math.max(0, (W - side.w - gap - pw) / 2);
    return {
      side: true,
      stage: { x: left, y: y0 + (H - side.h) / 2, w: side.w, h: side.h },
      panel: { x: left + side.w + gap, y: y0, w: pw, h: H },
    };
  }
  // the picture on top, the panel under it and as wide; spare height goes to the panel, then to the margins
  const pw = Math.max(below.w, Math.min(W, 520));
  const ph = clamp(H - below.h - gap, panelMin, 300);
  const top = y0 + Math.max(0, (H - below.h - gap - ph) / 2);
  return {
    side: false,
    stage: { x: x0 + (W - below.w) / 2, y: top, w: below.w, h: below.h },
    panel: { x: x0 + (W - pw) / 2, y: top + below.h + gap, w: pw, h: ph },
  };
}

export const boxStyle = (b) => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h });

// The way back, top left of a page.
export function BackButton({ onPress, label = 'Back', glass, style }) {
  return (
    <RoundButton onPress={onPress} label={label} glass={glass} style={style}>
      <Chevron />
    </RoundButton>
  );
}

/* A page. step (1 to 4) shows where you are in setting up; primary is the page's one main button and secondary a
   quieter one beside it. */
export function Page({ title, lede, step, stepName, onBack, backLabel, primary, secondary, children, note }) {
  const shape = useShape();
  const { pad } = shape;
  const bar = onBack || step ? (
    <View style={s.bar}>
      {onBack ? <BackButton onPress={onBack} label={backLabel} /> : <View />}
      {step ? <Steps step={step} name={stepName || title} /> : null}
    </View>
  ) : null;
  const heading = (
    <View style={s.heading}>
      <Tx style={T.large} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>{title}</Tx>
      {lede ? <Tx style={T.sub}>{lede}</Tx> : null}
    </View>
  );

  if (shape.wide) {
    const leftW = clamp(shape.innerW * 0.38, 264, 360);
    return (
      <View style={[s.page, s.wide, { paddingLeft: pad.left, paddingRight: pad.right }]}>
        <View style={{ width: leftW, paddingTop: pad.top, paddingBottom: pad.bottom }}>
          {bar}
          <View style={s.wideHeading}>{heading}</View>
          <View style={s.wideFoot}>
            {primary}
            {secondary}
          </View>
        </View>
        <ScrollView
          style={s.fill}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[s.cards, { paddingTop: pad.top + 4, paddingBottom: pad.bottom + 4 }]}
        >
          {children}
          {note}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={s.page}>
      {bar ? <View style={{ paddingTop: pad.top, paddingLeft: pad.left, paddingRight: pad.right }}><View style={s.column}>{bar}</View></View> : null}
      <ScrollView
        style={s.fill}
        contentContainerStyle={{ paddingLeft: pad.left, paddingRight: pad.right, paddingTop: bar ? 12 : pad.top + 16, paddingBottom: 24, alignItems: 'center' }}
      >
        <View style={[s.column, s.cards]}>
          {heading}
          {children}
          {note}
        </View>
      </ScrollView>
      {primary || secondary ? (
        <View style={[s.foot, { paddingLeft: pad.left, paddingRight: pad.right, paddingBottom: pad.bottom }]}>
          <View style={[s.column, s.footRow]}>
            {secondary ? <View style={s.fill}>{secondary}</View> : null}
            {primary ? <View style={s.fill}>{primary}</View> : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

/* The panel of a camera step: a small line saying where you are, a heading, a sentence, and the buttons. Beside the
   picture it is a column with the buttons at its foot; under the picture, the words on the left and the buttons on the
   right, unless it is too narrow for both. */
export function StepPanel({ frame, caption, title, tone, text, children, extra, fade }) {
  const column = frame.side || frame.panel.w < 440;
  const colour = tone === 'good' ? C.go : tone === 'warn' ? C.warn : C.ink;
  const words = (
    <View style={column ? s.panelWords : s.panelWordsRow}>
      {caption || null}
      {title ? <Tx style={[T.title, { color: colour }]} accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Tx> : null}
      {text ? <Tx style={T.sub}>{text}</Tx> : null}
      {extra || null}
    </View>
  );
  return (
    <View style={[boxStyle(frame.panel), s.panel, column ? s.panelColumn : s.panelRow, fade && s.faded]} pointerEvents={fade ? 'none' : 'auto'}>
      {words}
      {children ? <View style={column ? s.panelButtons : s.panelButtonsRow}>{children}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: C.bg },
  wide: { flexDirection: 'row', gap: 28 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  bar: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heading: { gap: 8 },
  cards: { gap: 24 },
  wideHeading: { flex: 1, justifyContent: 'center', paddingVertical: 12 },
  wideFoot: { gap: 10 },
  foot: { paddingTop: 12, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  footRow: { flexDirection: 'row', gap: 12 },
  panel: { backgroundColor: C.card, borderRadius: 20, padding: 16 },
  panelColumn: { justifyContent: 'space-between', gap: 12 },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  panelWords: { gap: 6, flexShrink: 1 },
  panelWordsRow: { flex: 1, gap: 4 },
  panelButtons: { gap: 10 },
  panelButtonsRow: { width: 190, gap: 10 },
  faded: { opacity: 0.35 },
});
