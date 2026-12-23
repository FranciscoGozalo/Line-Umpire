/* How a screen is laid out at whatever shape it has: an iPhone or an iPhone Duo, upright or on its side. Nothing here
   asks which device it is; only the window's size and its safe areas (the Dynamic Island, the Duo's system column,
   the Home indicator) decide.

   A page (every screen but the scoreboard, src/screens/Board.js): on The Tennis Broker's ground (ground.js), a large
   title, cards that scroll, and its main button pinned at the foot, the page fading away under the way back at the top
   and under the button at the foot, as TTB's does; where the window is wide and low, the title and the button go in a
   column on the left and the cards on the right; where an upright screen has a strip down one side that belongs to the
   system, the page's buttons live in the strip (strip.js). */
import React, { createContext, useContext, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ground, Echo, Edge } from './ground';
import { Chevron, Disclosure } from './icons';
import { Button, DiscButton, Divider, RoundButton, Row, SIZE, Tx } from './kit';
import { stripFor, stripHolds, stripSpacing } from './strip';
import { themed, useColours, useType } from './theme';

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

// The app's size, the room inside its safe areas with an even margin all round, and the strip down one side that
// belongs to the system, where the screen has one (strip.js).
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
  const strip = stripFor(w, h, inset);
  return { w, h, inset, pad, innerW, innerH: h - pad.top - pad.bottom, sideways: w > h, wide: w > h && innerW >= 680, strip };
}

export const boxStyle = (b) => ({ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h });

// The way back, top left of a page: glass, as it floats over what scrolls under it.
export function BackButton({ onPress, label = 'Back', style }) {
  const C = useColours();
  return (
    <RoundButton onPress={onPress} label={label} glass style={style}>
      <Chevron color={C.ink} />
    </RoundButton>
  );
}

// The page's ways on that are rows of its own list (where they are in the strip instead, only those it spares).
const Listed = createContext(null);

/* Where a page's listed ways on go in its list: inside one of its cards, after the card's own rows. Each is a row
   that opens something, with a hairline above it. Where the page's buttons live in the strip, these are there too,
   and this draws nothing, unless the strip had no room for some (spare): those stay rows here. */
export function ListedActions({ first }) {
  const rows = useContext(Listed);
  if (!rows || !rows.length) return null;
  return rows.map((a, i) => (
    <React.Fragment key={a.title}>
      {first && !i ? null : <Divider />}
      <Row title={a.title} detail={a.detail} icon={a.icon} onPress={a.onPress} disabled={a.disabled} chevron={<Disclosure />} />
    </React.Fragment>
  ));
}

/* A page's buttons in the strip: its other ways on as glass discs from the strip's top down, its main button a green
   disc at the strip's foot, each with its name under it, all on the system's own line. Between them the strip is
   empty and lets touches through to the page. A view laid over a page puts its own buttons there the same way
   (src/screens/CallView.js); one that can't be used yet says so with disabled, and one that deletes says danger (its
   picture and name in red). The discs are 48 and 18 points apart, closer where that many would reach the main one,
   and 44 only where even then they wouldn't fit (strip.js stripSpacing). */
export function Strip({ at, main, others }) {
  const C = useColours();
  const s = useS();
  const MainPicture = main && main.icon;
  const { disc, gap } = stripSpacing(at.box.h, !!main, others.map((a) => a.title));
  const compact = disc < SIZE.disc;
  return (
    <View style={[boxStyle(at.box), s.strip]} pointerEvents="box-none">
      <View style={{ gap }} pointerEvents="box-none">
        {others.map((a) => {
          const Picture = a.icon;
          return (
            <DiscButton key={a.title} title={a.title} label={a.label} hint={a.detail} onPress={a.onPress} disabled={a.disabled} compact={compact} danger={a.danger}>
              {Picture ? <Picture size={compact ? 22 : 24} color={a.danger ? C.dangerInk : C.ink} /> : null}
            </DiscButton>
          );
        })}
      </View>
      {main ? (
        <DiscButton main title={main.title} onPress={main.onPress} disabled={main.disabled}>
          {MainPicture ? <MainPicture size={28} color={C.onGreen} /> : null}
        </DiscButton>
      ) : null}
    </View>
  );
}

/* A page. actions describes the page's ways on, once, and the page draws them where the screen's shape puts them:
     main    its one main button: { title, onPress, icon, disabled }
     others  its quieter ways on, in order: { title, onPress, icon, detail, listed, spare, disabled }. listed marks
             one that is a row of the page's own list, which the page places with <ListedActions /> in one of its
             cards; spare, a listed one that stays a row there where the strip has no room for every way on.
   icon is one of the pictures of icons.js (the component itself: the strip gives it its size and colour).
   - Where the screen has a strip down one side that belongs to the system (strip.js: an iPhone Duo closed, upright)
     they live in the strip, each a disc with its name under it, and the page has no pinned foot. Where the strip
     can't hold them all at their usual size (strip.js stripHolds: three on the Duo, above the main one), the spare
     ones stay rows of the page's list, all of them, so the strip is the same however many ways on the page has
     today.
   - Everywhere else the main button is pinned at the page's foot (under the title where the window is wide and low)
     with the others beside it as quieter buttons, and those listed are rows of the page.
 */
export function Page({ title, lede, onBack, backLabel, actions, children, note }) {
  const shape = useShape();
  const T = useType();
  const s = useS();
  const { pad, w } = shape;
  const main = (actions && actions.main) || null;
  const others = ((actions && actions.others) || []).filter(Boolean);
  const inStrip = !!shape.strip && !!(main || others.length);
  // what goes in the strip, and what the strip spares for the page's list
  const stripped = !inStrip ? [] : others.length <= stripHolds(shape.strip.box.h, !!main) ? others : others.filter((a) => !(a.listed && a.spare));
  const mainButton = main && !inStrip ? <Button title={main.title} kind="primary" size="foot" onPress={main.onPress} disabled={main.disabled} /> : null;
  const quiet = inStrip ? [] : others.filter((a) => !a.listed).map((a) => <Button key={a.title} title={a.title} onPress={a.onPress} disabled={a.disabled} kind="glass" size="foot" />);
  const rows = others.filter((a) => a.listed && !stripped.includes(a));
  const body = <Listed.Provider value={rows}>{children}</Listed.Provider>;
  const bar = onBack ? (
    <View style={s.bar}>
      <BackButton onPress={onBack} label={backLabel} />
    </View>
  ) : null;
  const heading = (
    <View style={s.heading}>
      <Tx style={T.large} accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>{title}</Tx>
      {lede ? <Tx style={T.sub}>{lede}</Tx> : null}
    </View>
  );
  // the bar floats at the top, over what scrolls; the edge is drawn to its foot (or, with no bar, over the status bar)
  const edge = bar ? pad.top + SIZE.control + 6 : pad.top;
  const below = bar ? pad.top + SIZE.control + 14 : pad.top + 16;
  const floating = bar ? <View style={[s.barAt, { top: pad.top, left: pad.left, right: pad.right }]} pointerEvents="box-none"><View style={s.column}>{bar}</View></View> : null;

  if (shape.wide) {
    const leftW = clamp(shape.innerW * 0.38, 264, 360);
    const cardsFrom = pad.left + leftW + WIDE_GAP;
    // the cards scroll up under an edge as deep as the status bar's room (none on its side), and start clear of it
    const wideEdge = Math.max(4, shape.inset.top);
    return (
      <View style={s.page}>
        <Ground width={w} />
        <Echo width={w} />
        <View style={[s.wide, { paddingLeft: pad.left, paddingRight: pad.right }]}>
          <View style={{ width: leftW, paddingTop: pad.top, paddingBottom: pad.bottom }}>
            {bar}
            <View style={s.wideHeading}>{heading}</View>
            <View style={s.wideFoot}>
              {mainButton}
              {quiet}
            </View>
          </View>
          <ScrollView
            style={s.fill}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[s.cards, { paddingTop: wideEdge + 26, paddingBottom: pad.bottom + 4 }]}
          >
            {body}
            {note}
          </ScrollView>
        </View>
        <Edge width={w} depth={wideEdge} from={cardsFrom - 8} to={w - pad.right + 8} />
      </View>
    );
  }

  // the page's foot: its buttons at the screen's foot, over the page, which fades away under them
  const hasFoot = !!(mainButton || quiet.length);
  const footTall = hasFoot ? SIZE.foot + 12 + pad.bottom : 0;
  // with its buttons in the strip the page has no foot to keep it clear of the bottom safe area, so its own end does
  const end = hasFoot ? footTall + 20 : 24 + (inStrip ? pad.bottom : 0);
  return (
    <View style={s.page}>
      <Ground width={w} />
      <Echo width={w} />
      <ScrollView
        style={s.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingLeft: pad.left, paddingRight: pad.right, paddingTop: below, paddingBottom: end, alignItems: 'center' }}
      >
        <View style={[s.column, s.cards]}>
          {heading}
          {body}
          {note}
        </View>
      </ScrollView>
      <Edge width={w} depth={edge} />
      {floating}
      {hasFoot ? (
        <>
          <Edge width={w} depth={footTall - 4} foot />
          <View style={[s.foot, { paddingLeft: pad.left, paddingRight: pad.right, paddingBottom: pad.bottom }]} pointerEvents="box-none">
            <View style={[s.column, s.footRow]}>
              {quiet.map((b) => <View key={b.key} style={s.fill}>{b}</View>)}
              {mainButton ? <View style={s.fill}>{mainButton}</View> : null}
            </View>
          </View>
        </>
      ) : null}
      {inStrip ? <Strip at={shape.strip} main={main} others={stripped} /> : null}
    </View>
  );
}

// the gap between a wide page's column of words and its cards
const WIDE_GAP = 28;

const useS = themed((C) => StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, backgroundColor: C.bg },
  wide: { flex: 1, flexDirection: 'row', gap: WIDE_GAP },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  bar: { height: SIZE.control, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  barAt: { position: 'absolute' },
  heading: { gap: 6 },
  cards: { gap: 26 },
  wideHeading: { flex: 1, justifyContent: 'center', paddingVertical: 12 },
  wideFoot: { gap: 10 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12 },
  footRow: { flexDirection: 'row', gap: 12 },
  strip: { justifyContent: 'space-between' },
}));
