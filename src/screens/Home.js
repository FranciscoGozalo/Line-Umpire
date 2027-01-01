/* The app's first page, and the first of its three places (ui/tabs.js): the match being played, its score, its numbers so far and the
   way to its scoreboard; else how you have done, on the green card, and whom you have played most; or for somebody new what the app
   does. A new match is the lime plus among the page's buttons, as The Tennis Broker's New Session is (Francisco, 28 December 2026: "When
   opening the app, i should not open on the last match, starting a match should be like the tennis broker, a button on the side"); the
   very first one is the page's main button, where there is nothing else yet. The matches themselves are History's (Matches.js). */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAccount } from '../account';
import { useAchievements, useSeen } from '../achievements';
import { useBroker } from '../broker';
import { useBackup } from '../backup';
import { freshIn, PATCHES, TO_WIN } from '../core/achievements';
import { formatWords, isOver, sideLabels, winnerOf } from '../core/match';
import { inPlay } from '../core/naming';
import { rosterOf, statsFor, tallyOf } from '../core/players';
import { cap } from '../core/report';
import { asOpened } from '../core/state';
import { hours, momentsOf, tellingOf } from '../core/stats';
import { closeSample } from '../sample';
import { lookAt, useSeasons } from '../seasons';
import { useShown } from '../shown';
import { callHere, calling, newMatch } from '../umpire';
import { Card, Panel } from '../ui/card';
import { useEnd } from '../ui/end';
import { ClockIcon, GearIcon, PlusIcon, SpeakerIcon, WatchIcon } from '../ui/icons';
import { Compared, Disc, Go, Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Playing } from '../ui/matchup';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { PatchPicture } from '../ui/patch';
import { TrySample } from '../ui/sampled';
import { useColours, useLarger, useType } from '../ui/theme';
import { useWatch, WatchRow } from '../ui/watch';
import { clockOf, dayOf } from '../when';
import { wonWords } from './Player';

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

/* How you have done over every match kept, or those of the season being played once there are seasons (core/seasons.js), as a player's page says
   how they have (Player.js): the matches won of those played, the latest of them as dots, the last one last, and how the last few went; then when
   you last played, and how long you have been on court in all. */
const LATEST = 5;
function Form({ matches, season }) {
  const T = useType(); // the card's own: it is asked for within it
  const C = useColours();
  const { played, won, minutes } = tallyOf(matches);
  const apart = useLarger() > 1.1 ? '\n' : ' · '; // two lines where one is too short for both, no dot left hanging at its end
  const form = matches.map(winnerOf).filter((w) => w != null).map((w) => w === 0); // the latest first
  const run = form.findIndex((x) => x !== form[0]) < 0 ? form.length : form.findIndex((x) => x !== form[0]);
  return (
    <>
      <Tx style={T.soft}>{`${played === 1 ? 'Match won' : 'Matches won'}${season ? ` · ${season}` : ''}`}</Tx>
      <Tx maxFontSizeMultiplier={1.2} style={[s.won, T.num, { color: C.ink }]} accessibilityRole="header" accessibilityLabel={`${won} of ${played} ${played === 1 ? 'match' : 'matches'} won`}><Tx style={{ color: C.you }}>{won}</Tx>{` of ${played}`}</Tx>
      {form.length > 1 ? (
        <View style={s.form} accessible accessibilityLabel={`Latest results, the last one first: ${form.slice(0, LATEST).map((x) => (x ? 'won' : 'lost')).join(', ')}`}>
          {form.slice(0, LATEST).reverse().map((x, i) => <View key={i} style={[s.dot, x ? { backgroundColor: C.you } : { borderWidth: 2, borderColor: C.faint }]} />)}
          {run > 1 ? <Tx style={T.foot}>{`${form[0] ? 'Won' : 'Lost'} the last ${run}`}</Tx> : null}
        </View>
      ) : null}
      <Tx style={[T.foot, s.last]}>{`Last played ${dayOf(matches[0].id).replace(/ /g, '\u00a0')}${minutes ? `${apart}${hours(minutes)} on court` : ''}`}</Tx>
    </>
  );
}

// A season nothing has been played in yet (Seasons.js), or nothing with a result.
function Fresh({ name, any }) {
  const T = useType();
  return (
    <>
      <Tx style={T.title} accessibilityRole="header">{name}</Tx>
      <Tx style={[T.say, s.under]}>{any ? 'Your results appear here with the first match that has one.' : 'It starts with your next match.'}</Tx>
    </>
  );
}

// The patches won (core/achievements.js), the latest three to see, or before there are any the first three there are to win.
function Achieved({ onPress }) {
  const C = useColours();
  const all = useAchievements({ soon: true });
  const { seen } = useSeen();
  const big = useLarger() >= 1.2;
  const fresh = all ? freshIn(all, seen).length : 0;
  const n = all ? all.won.length : 0;
  const shown = (all && all.latest.length ? all.latest : PATCHES).slice(0, big ? 2 : 3);
  return (
    <Section title="Achievements">
      <Rows>
        <Row
          left={<View style={s.patches}>{shown.map((p) => <PatchPicture key={p.id} id={p.id} size={54} won={!!(all && all.latest.length)} style={all ? null : { opacity: 0 }} />)}</View>}
          title={all ? `${n} of ${TO_WIN}` : ' '}
          detail={fresh ? <Tx style={{ color: C.you }}>{fresh === 1 ? '1 new' : `${fresh} new`}</Tx> : null}
          opens
          onPress={onPress}
          label={all ? `Achievements, ${n} of ${TO_WIN} won${fresh ? `, ${fresh} new` : ''}` : 'Achievements'}
        />
      </Rows>
    </Section>
  );
}

// For somebody new, in place of how they have done: by name, where there is an account; they have just read the promise (Welcome.js).
function Said({ name }) {
  const T = useType(); // the card's own: it is asked for within it
  return (
    <>
      {/* the promise, as the site has it, in its two lines: a space no line breaks at would break a word at the largest text sizes */}
      {name ? <Tx style={T.title} accessibilityRole="header">{`Welcome, ${name}.`}</Tx> : <Tx style={T.title} accessibilityRole="header" accessibilityLabel="Your own umpire, on every court.">{'Your own umpire,\non every court.'}</Tx>}
      <Tx style={[T.say, s.under]}>Keep the score on Apple Watch. This iPhone is the umpire.</Tx>
    </>
  );
}
function Welcome() {
  const C = useColours();
  const { waiting: inCloud, restore } = useBackup();
  const line = (Icon, title, detail) => <Row key={title} left={<View style={s.icon}><Icon size={26} color={C.you} /></View>} title={title} detail={detail} label={`${title}. ${detail}`} />;
  return (
    <Rows>
      {inCloud ? <Row title={`Restore ${inCloud} ${inCloud === 1 ? 'Match' : 'Matches'} from iCloud`} step onPress={restore} /> : null}
      {line(WatchIcon, 'Score on Apple Watch', 'Tap whoever won the point.')}
      {line(SpeakerIcon, 'Hear Every Call', 'This iPhone calls the score out loud.')}
      {line(ClockIcon, 'Look Back on It', 'Each match is saved with its numbers and a reel.')}
      <TrySample />
    </Rows>
  );
}

/* Whether what was asked of the Watch has waited for a moment and more: in reach it is done at once, and nothing need be said. */
function useLate(asked) {
  const at = asked ? asked.at : 0;
  const [late, setLate] = useState(0);
  useEffect(() => {
    if (!at) return undefined;
    const wait = setTimeout(() => setLate(at), Math.max(0, at + 2000 - Date.now()));
    return () => clearTimeout(wait);
  }, [at]);
  return !!at && late === at;
}

export default function Home({ go, tab }) {
  const { kind, pad, h, mid } = useShape();
  const { groups } = useBroker();
  const { match: told, matches, people, warm: warming, opens, rules, sample } = useShown();
  const { match, warm } = asOpened({ match: told, warm: warming, opens });
  const trouble = useWatch();
  const { live: followed, signedIn, name: own } = useAccount();
  const live = match && !isOver(match) ? match : null;
  const [end, asking] = useEnd(live);
  const asked = live && rules && rules.id === live.id ? rules : null; // its rules, changed here and not yet there
  const late = useLate(asked);
  const played = live ? (late ? 'Waiting for Apple Watch…' : cap(formatWords((asked || live.setup).format))) : '';
  const following = !!live && followed === live.id;
  const [left, right] = [usePaneWidth(true, false), usePaneWidth(true, true)];
  // a match with a result: until there is one, the page is as it is for somebody new
  const decided = matches.some((m) => winnerOf(m) != null);
  // the season being played, and the one before it while there is nothing in this one yet
  const [now, before] = useSeasons();
  const its = now ? now.matches : matches;
  const begun = its.some((m) => winnerOf(m) != null);
  useEffect(() => lookAt(null), []); // the other pages are of it again too
  // nobody in it each time but oneself, and played as the last was; a match is always one's own, whichever were being looked at
  const start = () => { closeSample(); newMatch(groups, signedIn ? own : null); go('new'); };

  // as tall as its half of an open Duo, else as its words are
  const head = pad.t + 61 + (kind === 'tall' ? 54 : 0); // on an open Duo upright the app's places stand over the title
  const tall = kind === 'open' ? h - head - pad.b : kind === 'tall' ? mid - head - 30 : 0;
  let card;
  let rest;
  if (live) {
    card = <Playing match={live} warm={warm} w={left} onPress={() => go('board')} tall={tall} line={kind === 'open' ? h - head - pad.b - 250 : kind === 'phone' ? 190 : kind === 'closed' ? 160 : 0} short={kind === 'low'} />;
    rest = (
      <View style={s.parts}>
        <Rows>
          <SwitchRow title="Call the Score" detail="Out loud, even while iPhone is locked." value={calling()} onChange={callHere} />
          <Row title="Match Rules" detail={played} opens onPress={() => go('rules', live.id)} label={`Match rules, ${played}`} />
          {live.until ? <Row title="Court Time" value={`Until ${clockOf(live.until)}`} /> : null}
          <Row title="Follow Live" detail="Share a link to the score as you play." value={following ? 'On' : null} opens onPress={() => go('link', live.id)} label={`Follow live${following ? ', on' : ''}`} />
        </Rows>
        <SoFar match={live} most={kind === 'open' ? 6 : 3} tight={right < 330} moments={kind === 'open'} />
      </View>
    );
  } else {
    card = <Card style={s.card}>{!decided ? <Said name={signedIn && own ? inPlay(own) : null} /> : begun ? <Form matches={its} season={now && now.name} /> : <Fresh name={now.name} any={its.length > 0} />}</Card>;
    // whoever you have played most, as many as there is room for: each the way to their page
    const most = rosterOf(people, its).filter((p) => p.played).sort((a, b) => b.played - a.played).slice(0, kind === 'open' ? 5 : 3);
    rest = (
      <View style={s.parts}>
        {trouble && !sample ? <Rows><WatchRow words={trouble} /></Rows> : null}
        {decided ? <Achieved onPress={() => go('achievements')} /> : null}
        {decided && most.length ? <Section title="Played most"><Rows>{most.map((p) => <Row key={p.name} title={p.name} value={right < 330 ? `${p.won} of ${p.played}` : wonWords(p)} label={`${p.name}, won ${p.won} of ${p.played}`} left={<Disc name={p.name} />} opens onPress={() => go('player', p.name)} />)}</Rows></Section> : null}
        {decided && !begun && before.played ? <Section title="Last season"><Rows><Row title={before.name} value={wonWords(before)} opens onPress={() => { lookAt(before.id); tab('matches'); }} /></Rows></Section> : null}
        {decided ? null : <Welcome />}
      </View>
    );
  }
  // two of a width, or where there is little each as wide as its words
  const foot = kind === 'low' ? s.words : s.half;
  return (
    <>
      <Page
        title={live ? 'Playing Now' : 'Umpire'}
        tabs={{ at: 'home', pick: tab }}
        actions={[
          live || !decided ? null : { icon: PlusIcon, label: 'New Match', lime: true, onPress: start },
          { icon: GearIcon, label: 'Settings', onPress: () => go('settings') },
        ]}
        over={!!live}
        near
        left={card}
        right={rest}
        foot={live ? <View style={s.feet}><Go plain title="End Match" onPress={end} style={foot} /><Go title="Scoreboard" onPress={() => go('board')} style={foot} /></View> : decided ? null : <Go title="New Match" onPress={start} />}
      />
      {asking}
    </>
  );
}

const s = StyleSheet.create({
  parts: { gap: 24 },
  card: { paddingHorizontal: 22, paddingVertical: 22 },
  under: { marginTop: 8 },
  won: { fontSize: 46, lineHeight: 56, fontWeight: '600', letterSpacing: -1.4, marginTop: 4 },
  form: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  last: { marginTop: 14 },
  half: { flex: 1 },
  words: { flexGrow: 1 },
  feet: { flexDirection: 'row', gap: 10 },
  icon: { width: 32, alignItems: 'center' },
  note: { padding: 18 },
  patches: { flexDirection: 'row', gap: 8, marginVertical: -2 },
});
