/* The app's first page: the match being played, its score, its numbers so far and the way to its scoreboard; else the last one, told on
   the green card, with those before it under it, or for somebody new what the app does. One button: a new match (New.js). */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAccount } from '../account';
import { useBackup } from '../backup';
import { isOver, sideLabels } from '../core/match';
import { statsFor } from '../core/players';
import { afresh } from '../core/setup';
import { asOpened } from '../core/state';
import { long, momentsOf, tellingOf } from '../core/stats';
import { TRIAL } from '../trial';
import { callHere, calling, setUp, useUmpire } from '../umpire';
import { Card, Panel } from '../ui/card';
import { useEnd } from '../ui/end';
import { ClockIcon, GearIcon, SpeakerIcon, WatchIcon } from '../ui/icons';
import { Compared, Go, Round, Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Head, Playing } from '../ui/matchup';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { Result } from '../ui/result';
import { useColours, useType } from '../ui/theme';
import { useWatch, WatchRow } from '../ui/watch';
import { clockOf, dayOf } from '../when';
import { Story } from './Match';

function SoFar({ match, most, tight, moments }) {
  const T = useType();
  const stats = statsFor(match);
  const names = sideLabels(match.setup);
  if (!stats) return <Panel style={s.note}><Tx style={T.say}>Each point shows here as it’s played on Apple Watch. Tap whoever won it, or touch and hold for an ace or a winner.</Tx></Panel>;
  const told = moments ? momentsOf(match, stats) : [];
  return (
    <View style={s.parts}>
      <Section title="So far"><Panel>{tellingOf(stats).slice(0, most).map((r, i) => <React.Fragment key={r.title}>{i ? <Rule inset /> : null}<Compared {...r} names={names} tight={tight} /></React.Fragment>)}</Panel></Section>
      {told.length ? <Section title="Moments"><Rows>{told.map((m) => <Row key={m.label} title={m.label} detail={m.line} value={m.big} />)}</Rows></Section> : null}
    </View>
  );
}

// For somebody new, in place of a last match.
function Said() {
  const T = useType(); // the card's own: it is asked for within it
  return (
    <>
      {/* the promise, as the site has it, in its two lines: a space no line breaks at would break a word at the largest text sizes */}
      <Tx style={T.title} accessibilityRole="header" accessibilityLabel="Your own umpire, on every court.">{'Your own umpire,\non every court.'}</Tx>
      <Tx style={[T.say, s.under]}>Keep the score on Apple Watch. This iPhone is the umpire.</Tx>
    </>
  );
}
function Welcome({ go }) {
  const C = useColours();
  const { waiting: inCloud, restore } = useBackup();
  const line = (Icon, title, detail) => <Row key={title} left={<View style={s.icon}><Icon size={26} color={C.you} /></View>} title={title} detail={detail} label={`${title}. ${detail}`} />;
  return (
    <Rows>
      {inCloud ? <Row title={`Restore ${inCloud} ${inCloud === 1 ? 'Match' : 'Matches'} from iCloud`} step onPress={restore} /> : null}
      {line(WatchIcon, 'Score on Apple Watch', 'Tap whoever won the point.')}
      {line(SpeakerIcon, 'Hear Every Call', 'This iPhone calls the score out loud.')}
      {line(ClockIcon, 'Look Back on It', 'Each match is saved with its numbers and a reel.')}
      <Row title="See a Sample Match" step opens onPress={() => go('match', TRIAL)} />
    </Rows>
  );
}

export default function Home({ go }) {
  const { kind, pad, h, mid } = useShape();
  const { match: told, matches, setup, warm: warming, opens } = useUmpire();
  const { match, warm } = asOpened({ match: told, warm: warming, opens });
  const trouble = useWatch();
  const { live: followed } = useAccount();
  const live = match && !isOver(match) ? match : null;
  const [end, asking] = useEnd(live);
  const following = !!live && followed === live.id;
  const [left, right] = [usePaneWidth(true, false), usePaneWidth(true, true)];
  const last = matches[0];
  // empty each time, played as the last was
  const start = () => { setUp(afresh(setup)); go('new'); };

  // as tall as its half of an open Duo, else as its words are
  const head = pad.t + 61;
  const tall = kind === 'open' ? h - head - pad.b : kind === 'tall' ? mid - head - 30 : 0;
  let card;
  let rest;
  if (live) {
    card = <Playing match={live} warm={!!warm} w={left} onPress={() => go('board')} tall={tall} line={kind === 'open' ? h - head - pad.b - 250 : kind === 'phone' ? 190 : kind === 'closed' ? 160 : 0} short={kind === 'low'} />;
    rest = (
      <View style={s.parts}>
        <Rows>
          <SwitchRow title="Call the Score" detail="Out loud, even while iPhone is locked." value={calling()} onChange={callHere} />
          {live.until ? <Row title="Court Time" value={`Until ${clockOf(live.until)}`} /> : null}
          <Row title="Follow Live" detail="Share a link to the score as you play." value={following ? 'On' : null} opens onPress={() => go('link', live.id)} label={`Follow live${following ? ', on' : ''}`} />
        </Rows>
        <SoFar match={live} most={kind === 'open' ? 6 : 3} tight={right < 330} moments={kind === 'open'} />
      </View>
    );
  } else {
    const stats = last ? statsFor(last) : null;
    const low = kind === 'low';
    const line = kind === 'open' ? h - head - pad.b - 270 : kind === 'tall' ? mid - head - 200 : 190;
    card = last ? <Story match={last} stats={stats} small={low} room={left - 42} line={!low} beside={kind === 'tall'} h={line} over={<View style={s.day}><Head left={dayOf(last.id)} right={low ? long(stats.minutes) : null} /></View>} onPress={() => go('match', last.id)} /> : <Card style={s.card}><Said /></Card>;
    // as many of those before it as there is room for
    const more = matches.slice(1, kind === 'open' ? 5 : kind === 'closed' ? 2 : 3);
    rest = (
      <View style={s.parts}>
        {trouble ? <Rows><WatchRow words={trouble} /></Rows> : null}
        {more.length ? <Section title="Earlier matches"><Panel>{more.map((m, i) => <React.Fragment key={m.id}>{i ? <Rule inset /> : null}<Result match={m} tight={right < 300} onPress={() => go('match', m.id)} /></React.Fragment>)}</Panel></Section> : null}
        {last ? null : <Welcome go={go} />}
      </View>
    );
  }
  // two of a width, or where there is little each as wide as its words
  const foot = kind === 'low' ? s.words : s.half;
  return (
    <>
      <Page
        title={live ? 'Playing Now' : 'Umpire'}
        actions={(
          <>
            <Round icon={ClockIcon} label="Matches" onPress={() => go('matches')} />
            <Round icon={GearIcon} label="Settings" onPress={() => go('settings')} />
          </>
        )}
        over
        near
        left={card}
        right={rest}
        foot={live ? <View style={s.feet}><Go plain title="End Match" onPress={end} style={foot} /><Go title="Scoreboard" onPress={() => go('board')} style={foot} /></View> : <Go title="New Match" onPress={start} />}
      />
      {asking}
    </>
  );
}

const s = StyleSheet.create({
  parts: { gap: 24 },
  card: { paddingHorizontal: 22, paddingVertical: 22 },
  under: { marginTop: 8 },
  day: { marginBottom: 10 },
  half: { flex: 1 },
  words: { flexGrow: 1 },
  feet: { flexDirection: 'row', gap: 10 },
  icon: { width: 32, alignItems: 'center' },
  note: { padding: 18 },
});
