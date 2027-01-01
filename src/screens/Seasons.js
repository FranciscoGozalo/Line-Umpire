/* Seasons (core/seasons.js; Francisco, 1 January 2027: "Allow the user to "archive" matches or close/start a season so previous figures don't impact
   current statistics"): all there have been, one of them, and starting the next. A sheet, opened from History and from the menu that names the
   season (ui/season.js). Nothing here deletes a match. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { daysToStart, inSouth, nameFor } from '../core/seasons';
import { previewMenu } from '../preview';
import { lookAt, useSeasons } from '../seasons';
import { useShown } from '../shown';
import { joinSeason, renameSeason, startSeason } from '../umpire';
import { useAsk } from '../ui/ask';
import { Go, Row, Rows, Section, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { usePrompt } from '../ui/prompt';
import { useType } from '../ui/theme';
import { dayOf, fileDay } from '../when';
import { wonWords } from './Player';

const many = (n) => `${n} ${n === 1 ? 'match' : 'matches'}`;
// "10 Oct – 24 Nov 2026", from its first match to its last, and how many
const spanOf = ({ matches: m }) => (m.length ? fileDay(m[m.length - 1].id, m[0].id) : 'Starts with your next match');
const sumOf = (x) => [x.matches.length ? many(x.matches.length) : null, x.played ? wonWords(x) : null].filter(Boolean).join('. ');
const south = () => { try { return inSouth(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { return false; } };

export default function Seasons({ go, back }) {
  const T = useType();
  const seasons = useSeasons();
  return (
    <Page
      title="Seasons"
      onBack={back}
      left={(
        <View style={s.parts}>
          <Tx style={T.say}>{seasons.length ? 'Home, Trends, Players and History count the season you’re playing. To see another, tap its name at the top of Trends, Players or History.' : 'Start a season and your statistics begin again from there. The matches you’ve played stay in History, in a season of their own.'}</Tx>
          {seasons.length ? <Rows>{seasons.map((x) => <Row key={x.id} title={x.name} detail={spanOf(x)} value={x.now ? 'Now' : many(x.matches.length)} opens onPress={() => go('season', x.id)} label={`${x.name}${x.now ? ', being played now' : ''}. ${spanOf(x)}. ${sumOf(x)}`} />)}</Rows> : null}
        </View>
      )}
      foot={<Go title="Start a New Season" onPress={() => go('newseason')} />}
    />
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
  const before = seasons[i + 1];
  // joined to the one before it, it has no page
  useEffect(() => { if (!at) back(); }, [!at]);
  if (!at) return <Page title="Seasons" onBack={back} left={<View />} />;
  const rename = () => prompt({ title: 'Edit Name', message: 'What this season is called.', value: at.name, confirm: 'Save', onConfirm: (name) => renameSeason(id, name) });
  const join = () => ask({
    title: `Join ${at.name} to ${before.name}?`,
    message: `${at.matches.length ? `Its ${many(at.matches.length)} ${at.matches.length === 1 ? 'counts' : 'count'}` : 'Your next matches count'} in ${before.name} again. No match is deleted.`,
    confirm: 'Join',
    onConfirm: () => { lookAt(null); joinSeason(id); },
  });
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
            {before ? <Section footer={`Undoes the start of ${at.name}. No match is deleted.`}><Rows><Row title={`Join to ${before.name}`} step onPress={join} /></Rows></Section> : null}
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
            <Section title="Starts with" footer="You can join it to the season before at any time.">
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
