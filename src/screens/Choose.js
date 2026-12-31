/* Which matches a report is of (Francisco, 31 December 2026: "based on my own selection of matches… it could be based on the day. But could
   also be based on the matches that I select from the list from my history"): History's matches by day, the latest day ticked already, a whole
   day with one tap. From a player's page they are that player's. One match is its own report (Report.js), more are one together (Overall.js). */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { daysIn } from '../core/history';
import { resultOf, sideLabels, turned, winnerOf } from '../core/match';
import { placeOf, statsFor } from '../core/players';
import { long } from '../core/stats';
import { begin, dayFrom, tickIds, useChosen } from '../several';
import { useShown } from '../shown';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useType } from '../ui/theme';
import { dayOf } from '../when';

// A match in a line, from whoever's report it is to be: how it went, then who with and against
function lineOf(match, key) {
  const at = key ? placeOf(match, key) : null;
  const m = at && at.side ? turned(match) : match;
  const { sets } = resultOf(m);
  const w = winnerOf(m);
  const [own, them] = sideLabels(m.setup);
  return { title: `${w == null ? 'Not finished,' : w ? 'Lost' : 'Won'} ${sets.map((g) => g.join('–')).join(' ')}`, detail: `${own} v ${them}`, value: long(statsFor(m).minutes) };
}

export default function Choose({ go, back, id }) {
  const T = useType();
  const { matches: every } = useShown();
  const { ids, about } = useChosen();
  const key = id ? id.toLowerCase() : null;
  const matches = useMemo(() => (key ? every.filter((m) => placeOf(m, key)) : every), [every, key]);
  const days = useMemo(() => daysIn(matches), [matches]);
  const picked = matches.filter((m) => ids.includes(m.id));
  useEffect(() => { if (!picked.length) begin(dayFrom(matches), id || null); }, []);
  const n = picked.length;
  return (
    <Page
      title="Choose Matches"
      onBack={back}
      left={(
        <View style={s.parts}>
          <Tx style={T.say}>{`One report of the matches you tick${id ? `, for ${id}` : ''}.`}</Tx>
          {days.map((d) => {
            const all = d.matches.every((m) => ids.includes(m.id));
            return (
              <Section key={d.key} title={dayOf(d.matches[0].id)}>
                <Rows>
                  {d.matches.length > 1 ? <Row title="The Whole Day" value={`${d.matches.length} matches`} step ticked={all} onPress={() => tickIds(d.matches.map((m) => m.id), !all)} label={`The whole of ${dayOf(d.matches[0].id)}, ${d.matches.length} matches`} /> : null}
                  {d.matches.map((m) => { const l = lineOf(m, key || (about ? about.toLowerCase() : null)); return <Row key={m.id} {...l} ticked={ids.includes(m.id)} onPress={() => tickIds([m.id], !ids.includes(m.id))} label={`${l.title}. ${l.detail}. ${l.value}`} />; })}
                </Rows>
              </Section>
            );
          })}
        </View>
      )}
      foot={<Go title={n ? `Continue with ${n} ${n === 1 ? 'Match' : 'Matches'}` : 'Choose at Least One'} disabled={!n} onPress={() => (n === 1 ? go('report', picked[0].id) : go('overall'))} />}
    />
  );
}

const s = StyleSheet.create({ parts: { gap: 26 } });
