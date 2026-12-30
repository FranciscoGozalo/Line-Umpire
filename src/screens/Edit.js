/* A finished match put right (Edit Match, on its page): who played in it, its sets, and how it ended. What was seen of it stays where
   it still fits (core/match.js editMatch); games put in have no points, and the numbers say so. Nothing changes until Save. */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cleanName, formatWords, isOver, resultOf, sideLabels, stateOf } from '../core/match';
import { corrected } from '../core/state';
import { rosterOf } from '../core/players';
import { seat, seatOf, seatsOf, seatWords } from '../core/setup';
import { correct, useShown } from '../shown';
import { Card, Panel } from '../ui/card';
import { retiredWords } from '../ui/end';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { Disc, Go, Row, Rows, Rule, Section, SIDE, Tx } from '../ui/kit';
import { Page, Wide } from '../ui/page';
import { AddPlayer, narrowed } from '../ui/players';
import { themed, useBig, useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';
import { dayOf } from '../when';
import { Seats } from './Who';

const SETS = ['First set', 'Second set', 'Final set'];

// − and + with the number between them.
function Steps({ label, value, most, onChange }) {
  const C = useColours();
  const T = useType();
  const s = useS();
  const key = (Icon, by, words) => {
    const off = by < 0 ? value <= 0 : value >= most;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`${words} for ${label}`} accessibilityState={{ disabled: off }} disabled={off} onPress={() => { tick(); onChange(value + by); }} hitSlop={4} style={({ pressed }) => [s.key, { opacity: off ? 0.35 : pressed ? 0.5 : 1 }]}>
        <Icon size={20} color={C.ink} />
      </Pressable>
    );
  };
  return <View style={s.steps}>{key(MinusIcon, -1, 'One fewer')}<Tx maxFontSizeMultiplier={1.2} style={[s.figure, T.num]} accessibilityLabel={`${label}, ${value}`}>{value}</Tx>{key(PlusIcon, 1, 'One more')}</View>;
}

export default function Edit({ back, id }) {
  const s = useS();
  const T = useType();
  const big = useBig();
  const { matches, people } = useShown();
  const match = matches.find((m) => m.id === id);
  const had = useMemo(() => (match ? resultOf(match).sets : []), [match]);
  const [setup, setSetup] = useState(match && match.setup);
  const [sets, setSets] = useState(had);
  const [retired, setRetired] = useState(match ? match.retired : null);
  const [picked, setPicked] = useState(null); // the seat being filled
  const [typed, setTyped] = useState('');
  if (!match) return null;
  const { format } = match.setup;
  const single = format.sets === 1;
  const same = (a, b) => a.length === b.length && a.every((g, i) => g[0] === b[i][0] && g[1] === b[i][1]);
  // a set nobody has a game in is one not begun
  const given = sets.filter((g, i) => g[0] + g[1] > 0 || i < sets.length - 1);
  const change = { players: setup.players, sets: same(given, had) ? null : given, retired };
  const next = given.length ? corrected([match], id, change)[0] : match;
  const stands = next !== match;
  const after = stands ? stateOf(next) : null;
  const over = stands && after.over;
  // the next set, once those before it are done and nobody has won
  const wanted = stands && !over && !single ? Math.min(3, after.sets.length + 1) : sets.length;
  const shown = Array.from({ length: Math.max(sets.length, wanted) }, (_, i) => sets[i] || [0, 0]);
  const labels = sideLabels(setup);
  const tie = (i) => format.games === 0 || (i === 2 && format.final === 'tiebreak');
  const set = (i, side, n) => setSets(shown.map((g, k) => (k === i ? (side ? [g[0], n] : [n, g[1]]) : g)).slice(0, Math.max(i + 1, sets.length)));
  const touched = !same(given, had) || retired !== match.retired || JSON.stringify(setup.players) !== JSON.stringify(match.setup.players);
  const fill = (name) => { const { setup: to } = seat(setup, name, picked); setSetup({ ...setup, ...to }); setPicked(null); setTyped(''); };
  const save = () => { correct(id, change); back(); };
  const wrong = !stands && given.length ? 'These scores don’t make a match. A set is won by two games, or on a tie-break at 7–6.'
    : !given.length ? 'Put in at least one game.' : null;
  const roster = picked ? narrowed(rosterOf(people, matches), typed, (p) => p.name) : [];
  return (
    <Page
      title="Edit Match"
      bar={dayOf(id)}
      onBack={picked ? () => setPicked(null) : back}
      near
      within={picked ? 'who' : null}
      left={<Card style={s.card}><Wide>{(w) => <Seats all={seatsOf(setup)} at={picked || {}} setup={setup} w={w} onPick={(x) => setPicked({ side: x.side, i: x.i })} />}</Wide></Card>}
      right={picked ? (
        <Section title={seatWords(setup, picked.side, picked.i)}>
          <Panel>
            <AddPlayer typed={typed} setTyped={setTyped} onAdd={(name) => fill(cleanName(name))} />
            {roster.map(({ name }) => { const on = seatOf(setup, name); return <React.Fragment key={name}><Rule inset /><Row title={name} left={<Disc name={name} side={on ? on.side : null} />} value={on ? seatWords(setup, on.side, on.i) : null} ticked={!!on} onPress={() => fill(name)} /></React.Fragment>; })}
          </Panel>
        </Section>
      ) : (
        <View style={s.parts}>
          {shown.map((g, i) => (
            <Section key={i} title={tie(i) ? 'Match tie-break' : single ? 'The set' : SETS[i]}>
              <Panel>
                {[1, 0].map((side, k) => (
                  <React.Fragment key={side}>
                    {k ? <Rule inset /> : null}
                    {/* at the accessibility sizes a pair's names and the three beside them have no room on one line */}
                    <View style={[s.row, big && s.under]}>
                      <Tx numberOfLines={big ? 4 : 2} style={[T.body, !big && s.who, !side && s.you]}>{labels[side]}</Tx>
                      <Steps label={labels[side]} value={g[side]} most={tie(i) ? 40 : format.games + 1} onChange={(n) => set(i, side, n)} />
                    </View>
                  </React.Fragment>
                ))}
              </Panel>
            </Section>
          ))}
          {wrong ? <Tx style={[T.soft, s.wrong]} accessibilityLiveRegion="polite">{wrong}</Tx> : null}
          {over ? null : (
            <Section title="How it ended">
              <Rows>
                <Row title="Not Finished" ticked={retired == null} onPress={() => setRetired(null)} />
                {labels.map((label, side) => <Row key={side} title={retiredWords(label)} ticked={retired === side} onPress={() => setRetired(side)} />)}
              </Rows>
            </Section>
          )}
          <Tx style={[T.foot, s.foot]}>{`${formatWords(format)}. Games you put in have no points, so they aren’t in the numbers.`}</Tx>
        </View>
      )}
      foot={picked ? null : <Go title="Save" disabled={!touched || !stands} onPress={save} />}
    />
  );
}
export const canEdit = (match) => isOver(match);

const useS = themed((C) => StyleSheet.create({
  card: { paddingTop: 10, paddingBottom: 18 },
  parts: { gap: 24 },
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: SIDE, paddingRight: 10 },
  under: { flexDirection: 'column', alignItems: 'flex-start', gap: 6, paddingVertical: 12 },
  who: { flex: 1 },
  you: { color: C.you, fontWeight: '600' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  key: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  figure: { width: 48, textAlign: 'center', color: C.ink, fontSize: 24, lineHeight: 30, fontWeight: '600', letterSpacing: -0.5 },
  wrong: { color: C.danger, marginHorizontal: SIDE },
  foot: { marginHorizontal: SIDE },
}));
