/* One report of several matches (core/overallreport.js), for any of those who played them: its cover while its choices are made, and the whole of
   it made when it is shared, as a match's own is (Report.js). Which matches it is of is chosen before it (Choose.js). */
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ofSeveral } from '../core/coach';
import { rowsIn } from '../core/coached';
import { partsOf } from '../core/figures';
import { allNamedFor } from '../core/naming';
import { overallOf } from '../core/overall';
import { placeOf } from '../core/players';
import { useTold } from '../coached';
import { dayWhole, makeOverall, overallCover } from '../report';
import { dayFrom, setAbout, useChosen } from '../several';
import { useShown } from '../shown';
import { useCoach } from '../ui/coach';
import { Leaf, Making, useCovering, useMaking, useSheetOf } from '../ui/covering';
import { Disc, Row, Rows, Section } from '../ui/kit';
import { useNames } from '../ui/named';
import { Page } from '../ui/page';

const small = (n) => n.toLowerCase();

export default function Overall({ back }) {
  const { matches } = useShown();
  const { ids, about } = useChosen();
  const latest = useMemo(() => dayFrom(matches), [matches]);
  const picked = useMemo(() => { const of = matches.filter((m) => ids.includes(m.id)); return of.length ? of : matches.filter((m) => latest.includes(m.id)); }, [matches, ids, latest]);
  return picked.length ? <Of {...{ back, picked, about }} /> : null;
}
function Of({ back, picked, about }) {
  // everyone named in them, whoever keeps the score first; and you, where a match has no name for that
  const people = useMemo(() => {
    const all = new Map();
    for (const m of picked) for (const pair of m.setup.players) for (const n of pair) if (n) { const at = all.get(small(n)) || { name: n, in: 0 }; at.in++; all.set(small(n), at); }
    const first = picked.map((m) => m.setup.players[0][0]).find(Boolean);
    return [...(picked.some((m) => !m.setup.players[0][0]) ? [{ name: null, in: picked.length }] : []), ...[...all.values()].sort((a, b) => (b.name === first) - (a.name === first) || b.in - a.in)];
  }, [picked]);
  const who = people.find((p) => p.name && about && small(p.name) === small(about)) || people[0];
  const { names, row } = useNames(people.some((p) => p.name));
  // as they are to be named, and whose it is as they are named there
  const o = useMemo(() => {
    const shown = allNamedFor(picked, names);
    if (!who.name) return overallOf(shown, null);
    const k = picked.findIndex((m) => placeOf(m, small(who.name)));
    const at = placeOf(picked[k], small(who.name));
    return overallOf(shown, shown[k].setup.players[at.side][at.i]);
  }, [picked, names, who]);
  const [view, rows, day] = useMemo(() => [ofSeveral(o), rowsIn(partsOf({ setup: { format: { sets: 1 } } }, o.stats)), dayWhole(o)], [o]);
  const coach = useCoach(view, rows);
  const told = useTold(o, day);
  const covering = useCovering();
  const { look, tint, ground, laid } = covering;
  const cover = useMemo(() => ({ look, ground }), [look, ground]);
  const page = useMemo(() => overallCover(o, cover), [o, cover]);
  const making = useMaking(() => makeOverall(o, { ...cover, notes: coach.notes, paragraphs: told.paragraphs }), coach.writing || told.writing || !laid, [who.name, names, covering.of, picked.map((m) => m.id).join(), coach.of, JSON.stringify(told.paragraphs)].join('|'));
  const sized = useSheetOf();
  return (
    <Page
      onBack={back}
      bar="Overall Report"
      over
      left={<Leaf html={page} label={`The report’s cover, for ${who.name || 'you'}`} sized={sized} tint={tint} failed={making.failed}>{covering.unseen}</Leaf>}
      foot={<Making {...making} />}
      right={(
        <View style={own.parts}>
          {people.length > 1 ? (
            <Section title="Report for" footer={who.in < picked.length ? `${who.name} played in ${who.in} of these ${picked.length} matches.` : null}>
              <Rows>{people.map((p) => <Row key={p.name || ''} left={p.name ? <Disc name={p.name} /> : null} title={p.name || 'You'} ticked={p === who} onPress={() => setAbout(p.name)} />)}</Rows>
            </Section>
          ) : null}
          <Rows><Row title="Matches" value={picked.length} opens onPress={back} /></Rows>
          {coach.choice}
          {covering.choices}
          {row}
        </View>
      )}
    />
  );
}

const own = StyleSheet.create({ parts: { gap: 30 } });
