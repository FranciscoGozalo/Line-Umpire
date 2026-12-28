/* The app's three places, Home, Players and History, as The Tennis Broker has Today, Players, Board and History (Francisco, 28 December
   2026: "History and players should be separate buttons"; "The tennis broker and the tennis umpire should look like a suite of apps from
   the same family"). They lie where The Tennis Broker's do: a glass bar along the foot of an iPhone, each a picture over its name; at the
   foot of the system's column on an iPhone Duo, one under another, the page's own buttons above them; at the right edge of an iPhone on
   its side; and along the top of an open Duo upright, by name. The pictures are The Tennis Broker's own for the same places: a house,
   two people, a clock, filled.

     at    which of them the page is            pick(id)  another is chosen */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Glass } from './glass';
import { ClockIcon, HouseIcon, PeopleIcon } from './icons';
import { oneLine, Tx } from './kit';
import { useColours } from './theme';

export const TABS = [['home', 'Home', HouseIcon], ['players', 'Players', PeopleIcon], ['matches', 'History', ClockIcon]];
export const isTab = (at) => TABS.some(([id]) => id === at);

/* How they lie on a screen (shape.js): 'side' wherever the page's own buttons stand one under another, 'top' on an open Duo upright,
   else 'foot'. */
export const tabsLie = (sh) => (sh.column || sh.kind === 'low' ? 'side' : sh.kind === 'tall' ? 'top' : 'foot');
export const FOOT_BAR = 62; // how tall the bar along the foot is
export const TABS_LIFT = FOOT_BAR + 10; // and how far it lifts what else floats at a page's foot
const SIDE = 50; // how wide the one at the side is

export function Tabs({ at, pick, shape: sh }) {
  const C = useColours();
  const lie = tabsLie(sh);
  const chosen = { backgroundColor: C.dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(15, 21, 18, 0.09)' };
  const one = (style, inside) => ([id, name, Picture]) => {
    const on = id === at;
    return (
      <Pressable key={id} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => { if (!on) pick(id); }} hitSlop={lie === 'side' ? 3 : 0} style={[style, on && chosen]}>
        {inside(name, Picture, on ? C.you : C.soft, on)}
      </Pressable>
    );
  };
  if (lie === 'side') {
    const edge = sh.column ? { [sh.column.side]: sh.column.in - SIDE / 2 } : { right: Math.max(14, sh.inset.right - 45) - 3 };
    return (
      <View style={[s.at, edge, { bottom: sh.column ? sh.pad.b : 12 }]}>
        <Glass interactive={false} style={s.side} accessibilityRole="tablist">
          {TABS.map(one(s.round, (name, Picture, color) => <Picture size={24} color={color} filled />))}
        </Glass>
      </View>
    );
  }
  if (lie === 'top') {
    return (
      <View style={[s.at, s.across, { top: sh.pad.t, pointerEvents: 'box-none' }]}>
        <Glass interactive={false} style={s.top} accessibilityRole="tablist">
          {TABS.map(one(s.word, (name, Picture, color, on) => <Tx {...oneLine(0.8)} maxFontSizeMultiplier={1.15} style={{ color: on ? C.ink : C.soft, fontSize: 16, fontWeight: on ? '600' : '500', letterSpacing: -0.2 }}>{name}</Tx>))}
        </Glass>
      </View>
    );
  }
  return (
    <View style={[s.at, s.across, { bottom: sh.pad.b, pointerEvents: 'box-none' }]}>
      <Glass interactive={false} style={s.foot} accessibilityRole="tablist">
        {TABS.map(one(s.tab, (name, Picture, color) => (
          <>
            <Picture size={24} color={color} filled />
            <Tx numberOfLines={1} maxFontSizeMultiplier={1.15} style={[s.name, { color }]}>{name}</Tx>
          </>
        )))}
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  at: { position: 'absolute' },
  across: { left: 0, right: 0, alignItems: 'center' },
  foot: { flexDirection: 'row', height: FOOT_BAR, borderRadius: FOOT_BAR / 2, padding: 4, gap: 2 },
  tab: { width: 92, borderRadius: (FOOT_BAR - 8) / 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  name: { fontSize: 11, lineHeight: 14, fontWeight: '600', letterSpacing: 0.1 },
  side: { width: SIDE, borderRadius: SIDE / 2, padding: 3, gap: 2 },
  round: { width: SIDE - 6, height: SIDE - 6, borderRadius: (SIDE - 6) / 2, alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', height: 44, borderRadius: 22, padding: 4, gap: 2 },
  word: { minWidth: 86, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
