/* A player over their matches: how many they have won, how they serve and how that has gone from match to match, who with,
   and the matches themselves. */
import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { resultOf } from '../core/match';
import { playerOf } from '../core/players';
import { previewMenu } from '../preview';
import { chooseFrom } from '../several';
import { useSeason } from '../seasons';
import { Card } from '../ui/card';
import { PencilIcon, ReportIcon } from '../ui/icons';
import { Disc, Row, Rows, Section, Tx } from '../ui/kit';
import { Line } from '../ui/line';
import { Page } from '../ui/page';
import { useRename } from '../ui/rename';
import { SeasonChoice } from '../ui/season';
import { useColours, useType } from '../ui/theme';
import { dayOf } from '../when';

const LINE_MOST = 12; // matches on the chart, the latest
const FORM = 8; // the last results shown, a dot each
export const wonWords = ({ played, won }) => (played ? `Won ${won} of ${played}` : 'No matches yet');

function About({ p, line, whole }) {
  const T = useType();
  const C = useColours();
  return (
    <>
      <View style={s.about}>
        <View style={s.words}>
          {whole ? <Tx style={T.name} accessibilityRole="header">{p.name}</Tx> : null}
          <Tx style={T.soft}>{p.played === 1 ? 'Match won' : 'Matches won'}</Tx>
          <Tx maxFontSizeMultiplier={1.2} style={[s.won, T.num, { color: C.ink }]}><Tx style={{ color: C.you }}>{p.won}</Tx>{` of ${p.played}`}</Tx>
          {p.form.length > 2 ? (
            <View style={s.form} accessible accessibilityLabel={`Latest results, the last one first: ${p.form.slice(0, FORM).map((x) => (x ? 'won' : 'lost')).join(', ')}`}>
              {p.form.slice(0, FORM).reverse().map((x, i) => <View key={i} style={[s.dot, x ? { backgroundColor: C.you } : { borderWidth: 2, borderColor: C.faint }]} />)}
              {p.run > 1 ? <Tx style={T.foot}>{`${p.form[0] ? 'Won' : 'Lost'} the last ${p.run}`}</Tx> : null}
            </View>
          ) : null}
        </View>
        <Disc name={p.name} side={0} size={58} />
      </View>
      {line.length > 1 ? (
        <View style={s.served}>
          <Tx style={T.soft}>Points won on serve</Tx>
          <Line points={line.map((x) => ({ label: dayOf(x.id), value: x.percent }))} label={`Points won on serve, match by match: ${line.map((x) => `${dayOf(x.id)} ${x.percent}%`).join(', ')}`} />
        </View>
      ) : null}
    </>
  );
}

// part: 'serve' or 'rest'; whole: all of them under each other, with the name over them (beside the list on an open Duo)
export function PlayerParts({ name, go, part, whole }) {
  const T = useType();
  const { matches } = useSeason();
  const p = useMemo(() => playerOf(matches, name), [matches, name]);
  if (!p) return part === 'rest' ? null : <View>{whole ? <Tx style={T.title} accessibilityRole="header">{name}</Tx> : null}<Tx style={T.say}>No matches yet.</Tx></View>;
  const line = p.line.slice(-LINE_MOST);
  const some = p.line.length < p.played;
  const serve = <Card><About {...{ p, line, whole }} /></Card>;
  const rest = (
    <View style={s.parts}>
      {p.rows.length ? (
        <Section title="Serve" footer={some ? 'In doubles, from the matches where it was said who served.' : null}>
          <Rows>{p.rows.map((r) => <Row key={r.title} title={r.title} detail={r.last && r.last !== '–' ? `Last match ${r.last}` : null} value={r.value} label={`${r.title}: ${r.value}${r.last && r.last !== '–' ? `. Last match ${r.last}` : ''}`} />)}</Rows>
        </Section>
      ) : null}
      {p.more.length ? <Section title="In all their matches" footer={p.matches.some((m) => m.setup.kind === 'doubles') ? 'In doubles, these are counted for their pair.' : null}><Rows>{p.more.map((r) => <Row key={r.title} title={r.title} value={r.value} />)}</Rows></Section> : null}
      {p.opponents.length ? <Section title="Head to head"><Rows>{p.opponents.map((x) => <Row key={x.name.toLowerCase()} left={<Disc name={x.name} />} title={x.name} detail={`Last ${x.last.words}`} value={wonWords(x)} label={`Against ${x.name}: ${wonWords(x)}. Last ${x.last.words}, ${dayOf(x.last.id)}`} />)}</Rows></Section> : null}
      {p.partners.length ? <Section title="Partners"><Rows>{p.partners.map((x) => <Row key={x.name.toLowerCase()} left={<Disc name={x.name} />} title={x.name} value={wonWords(x)} />)}</Rows></Section> : null}
      <Section title="Matches">
        <Rows>{p.matches.map((m) => { const { words } = resultOf(m); return <Row key={m.id} title={words} detail={dayOf(m.id)} label={`${words}. ${dayOf(m.id)}`} opens onPress={() => go('match', m.id)} />; })}</Rows>
      </Section>
    </View>
  );
  return whole ? <View style={[s.parts, { gap: 26 }]}>{serve}{rest}</View> : part === 'serve' ? serve : rest;
}

// The pencil, on their page and beside the list on an open Duo.
export const editName = (name, onPress) => ({ icon: PencilIcon, label: `Edit ${name}’s name`, short: 'Edit Name', onPress });

export default function Player({ go, back, id }) {
  const { matches } = useSeason();
  const p = useMemo(() => playerOf(matches, id), [matches, id]);
  const [edit, over] = useRename((to) => go('player', to, true));
  useEffect(() => { if (previewMenu === 'edit') edit(id); }, []);
  return <><Page title={p ? p.name : id} onBack={back} actions={[p ? { icon: ReportIcon, label: `Report for ${id}`, short: 'Report', onPress: () => chooseFrom(go, p.matches, id) } : null, editName(id, () => edit(id))]} left={<View style={{ gap: 18 }}><SeasonChoice go={go} /><PlayerParts name={id} go={go} part="serve" /></View>} right={p ? <PlayerParts name={id} go={go} part="rest" /> : null} />{over}</>;
}

const s = StyleSheet.create({
  parts: { gap: 28 },
  about: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  words: { flex: 1, gap: 2 },
  won: { fontSize: 38, lineHeight: 46, fontWeight: '600', letterSpacing: -1.2 },
  form: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  dot: { width: 11, height: 11, borderRadius: 6 },
  served: { marginTop: 18, gap: 4 },
});
