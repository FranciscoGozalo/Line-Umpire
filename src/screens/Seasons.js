/* Seasons (core/seasons.js; Francisco, 1 January 2027: "Allow the user to "archive" matches or close/start a season so previous figures don't impact
   current statistics"): all there have been, one of them, and starting the next. A sheet, opened from History and from the menu that names the
   season (ui/season.js). A season is deleted from its page or with a swipe, as a match is (Francisco, the same day: "I saw no way to remove/delete a
   season I previously created"), and nothing here deletes a match. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { daysToStart, inSouth, nameFor, takesOver } from '../core/seasons';
import { previewMenu } from '../preview';
import { lookAt, useSeasons } from '../seasons';
import { useShown } from '../shown';
import { deleteSeason, renameSeason, startSeason } from '../umpire';
import { useAsk } from '../ui/ask';
import { Panel } from '../ui/card';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { usePrompt } from '../ui/prompt';
import { useSwipeList } from '../ui/swipeList';
import { useType } from '../ui/theme';
import { dayOf, fileDay } from '../when';
import { wonWords } from './Player';

const many = (n) => `${n} ${n === 1 ? 'match' : 'matches'}`;
// "10 Oct – 24 Nov 2026", from its first match to its last, and how many
const spanOf = ({ matches: m }) => (m.length ? fileDay(m[m.length - 1].id, m[0].id) : 'Starts with your next match');
const sumOf = (x) => [x.matches.length ? many(x.matches.length) : null, x.played ? wonWords(x) : null].filter(Boolean).join('. ');
const south = () => { try { return inSouth(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return false; } };

// what is asked before one is deleted, and where its matches go
function toDelete(seasons, x) {
  const then = takesOver(seasons, x.id);
  const n = x.matches.length;
  const its = !then ? 'Every match counts together again.' : n ? `Its ${many(n)} ${n === 1 ? 'counts' : 'count'} in ${then.name}.` : x.now ? `Your next matches count in ${then.name}.` : '';
  return { title: `Delete ${x.name}?`, message: `${its} No match is deleted.`.trim(), confirm: 'Delete' };
}

export default function Seasons({ go, back }) {
  const T = useType();
  const seasons = useSeasons();
  const [rows, sheet] = useSwipeList({
    ruled: false,
    items: seasons,
    idOf: (x) => x.id,
    question: (x) => toDelete(seasons, x),
    onDelete: (x) => { lookAt(null); deleteSeason(x.id); },
    row: (x, { closeFirst, remove }) => <Row title={x.name} detail={spanOf(x)} value={x.now ? 'Now' : many(x.matches.length)} opens onPress={closeFirst(() => go('season', x.id))} actions={[{ name: 'delete', label: 'Delete' }]} onAction={remove} label={`${x.name}${x.now ? ', being played now' : ''}. ${spanOf(x)}. ${sumOf(x)}`.trim()} />,
  });
  return (
    <>
      <Page
        title="Seasons"
        onBack={back}
        left={(
          <View style={s.parts}>
            <Tx style={T.say}>{seasons.length ? 'Home, Trends, Players and History count the season you’re playing. To see another, tap its name at the top of Trends, Players or History.' : 'Start a season and your statistics begin again from there. The matches you’ve played stay in History, in a season of their own.'}</Tx>
            {seasons.length ? <Panel>{rows}</Panel> : null}
          </View>
        )}
        foot={<Go title="Start a New Season" onPress={() => go('newseason')} />}
      />
      {sheet}
    </>
  );
}

// id: whose page it is
export function Season({ go, back, home, id }) {
  const T = useType();
  const seasons = useSeasons();
  const [prompt, box] = usePrompt();
  const [ask, sheet] = useAsk();
  const i = seasons.findIndex((x) => x.id === id);
  const at = seasons[i];
  // deleted, it has no page
  useEffect(() => { if (!at) back(); }, [!at]);
  if (!at) return <Page title="Seasons" onBack={back} left={<View />} />;
  const rename = () => prompt({ title: 'Edit Name', message: 'What this season is called.', value: at.name, confirm: 'Save', onConfirm: (name) => renameSeason(id, name) });
  const remove = () => ask({ ...toDelete(seasons, at), onConfirm: () => { lookAt(null); deleteSeason(id); } });
  return (
    <>
      <Page
        title={at.name}
        onBack={back}
        left={(
          <View style={s.parts}>
            <Tx style={T.say}>{[spanOf(at), sumOf(at)].filter(Boolean).join('\n')}</Tx>
            <Rows>
              {at.matches.length ? <Row title="Show in History" opens onPress={() => { lookAt(at.now ? null : id); home('matches'); }} /> : null}
              <Row title="Edit Name" step onPress={rename} />
            </Rows>
            <Section footer="No match is deleted."><Rows><Row title="Delete Season" danger onPress={remove} /></Rows></Section>
          </View>
        )}
      />
      {box}
      {sheet}
    </>
  );
}

export function NewSeason({ back }) {
  const T = useType();
  const { matches, seasons: starts } = useShown();
  const seasons = useSeasons();
  const days = daysToStart(matches, starts);
  const [first] = useState(() => Date.now()); // "your next match": any from now on
  const [from, setFrom] = useState(0); // the day it begins with, or 0 for the next match
  const [named, setNamed] = useState('');
  const [prompt, box] = usePrompt();
  const begins = from || first;
  const suggested = nameFor(begins, { taken: seasons.length ? seasons.map((x) => x.name) : [nameFor(matches.length ? Math.min(begins, new Date(matches[matches.length - 1].id).getTime()) : begins, { to: begins, south: south() })], south: south() });
  const name = named || suggested;
  const rename = () => prompt({ title: 'Season’s Name', message: 'What this season is called.', value: name, confirm: 'Save', onConfirm: (typed) => setNamed(typed.trim()) });
  useEffect(() => { if (previewMenu === 'name') rename(); }, []);
  const start = () => { if (startSeason({ from: begins, name, south: south() })) lookAt(null); back(); };
  return (
    <>
      <Page
        title="New Season"
        onBack={back}
        left={(
          <View style={s.parts}>
            <Tx style={T.say}>Your statistics begin again from here. Every match before it stays in History.</Tx>
            <Rows><Row title="Name" value={name} opens onPress={rename} /></Rows>
            <Section title="Starts with" footer="You can delete a season at any time. No match is deleted with it.">
              <Rows>
                <Row title="Your Next Match" ticked={!from} onPress={() => setFrom(0)} />
                {days.map((d) => <Row key={d.from} title={dayOf(d.id)} detail={many(d.n)} ticked={from === d.from} onPress={() => setFrom(d.from)} label={`${dayOf(d.id)}, ${many(d.n)}`} />)}
              </Rows>
            </Section>
          </View>
        )}
        foot={<Go title={`Start ${name}`} onPress={start} />}
      />
      {box}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 26 } });
