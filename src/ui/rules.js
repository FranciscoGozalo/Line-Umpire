/* How a match is played, as rows: how long it is, the rules that go with that, its court, and what Apple Watch watches for. New Match has them, and
   so has a match being played, or played on (screens/Rules.js). */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { courtTimes } from '../core/match';
import { lengths } from '../core/setup';
import { previewMenu } from '../preview';
import { clockOf } from '../when';
import { Row, Rows, SwitchRow, Tx } from './kit';
import { themed, useColours, useType } from './theme';
import { tick } from './touch';
import { Unfold } from './unfold';

export const Lengths = ({ of, onPick }) => <Rows>{lengths(of).map((x) => <Row key={x.id} title={x.name} ticked={x.on} onPress={() => onPick(x.id)} />)}</Rows>;
export const switchRows = (list, onTurn) => list.map((x) => <SwitchRow key={x.id} title={x.name} detail={x.detail} value={x.on} onChange={() => onTurn(x.id)} />);

/* A fault, or an ace, recorded with no hand on the Watch: they are the Watch's own options, set here too with the rest of how a match is played,
   and only where the Watch has them (core/arm.js). */
const ARM = 'On Apple Watch, raise your arm for a fault on the other side’s serve, and hold it up until you feel a tap.';
const TWIST = 'On Apple Watch, twist your wrist over and back twice, quickly, for an ace.';
// an arm is watched for only while the match is a workout there
const NO_ARM = 'Requires Match as a Workout, in Options on Apple Watch.';
const watched = (key, title, detail) => (it, onChange) => (it.known ? <SwitchRow key={key} title={title} detail={it.can ? detail : NO_ARM} value={it.can && it.on} onChange={onChange} disabled={!it.can} /> : null);
export const armRow = watched('arm', 'Raised Arm', ARM);
export const twistRow = watched('twist', 'Double Twist', TWIST);

/* When the court is booked to, if it is: with ten minutes to go, with five, and as it is up, Apple Watch taps the wrist and the umpire says
   so. The times open under the row. It can be put in or changed on the Watch as they play. */
export function CourtTime({ until, onPick }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const [open, setOpen] = useState(previewMenu === 'court');
  const [times] = useState(() => { const all = courtTimes(); return !until || all.includes(until) ? all : [until, ...all].sort((a, b) => a - b); });
  const pick = (at) => () => { if (at !== until) tick(); onPick(at); setOpen(false); };
  const one = (at, words, label) => (
    <Pressable key={words} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: until === at }} onPress={pick(at)} style={({ pressed }) => [s.time, until === at && s.on, { opacity: pressed ? 0.5 : 1 }]}>
      <Tx maxFontSizeMultiplier={1.4} style={[T.body, T.num, until === at && { color: C.onLime, fontWeight: '600' }]}>{words}</Tx>
    </Pressable>
  );
  return (
    <>
      <Row title="Court Time" detail="Taps your wrist as it runs out." value={until ? clockOf(until) : 'Off'} onPress={() => setOpen(!open)} label={`Court Time, ${until ? `until ${clockOf(until)}` : 'off'}`} />
      <Unfold open={open}><View style={s.times} accessibilityRole="radiogroup" accessibilityLabel="The court is booked until">{one(null, 'Off', 'Off')}{times.map((at) => one(at, clockOf(at), `Until ${clockOf(at)}`))}</View></Unfold>
    </>
  );
}

const useS = themed((C) => StyleSheet.create({
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingBottom: 16 },
  time: { minWidth: 76, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  on: { backgroundColor: C.lime },
}));
