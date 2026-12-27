/* The app's first page. A match to begin: who is playing (Who.js asks, from the players kept here), on the green card, with
   how they have done against each other before; who serves and what kind of match, each tapped to change it; and one button.
   Under them the last match played, or for somebody new what the app does. The match is begun on Apple Watch, which keeps
   its score; while one is being played there, the page is that match: its score, its numbers so far, and the way to its
   scoreboard. */
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { watch } from '../../modules/umpire';
import { useAccount } from '../account';
import { useBackup } from '../backup';
import { linesFor } from '../core/ahead';
import { formatWords, isOver, sampleOf, sideLabels } from '../core/match';
import { statsFor } from '../core/players';
import { formatItems, formatPicked, lengthWords, nobody, serveItems, serveIn, servePicked, serveWords } from '../core/setup';
import { momentsOf, tellingOf } from '../core/stats';
import { hear, stopHearing, useHearing } from '../hearing';
import { STOPPED, useStopped } from '../names';
import { previewMenu, previewScreen } from '../preview';
import { TRIAL } from '../trial';
import { begin, callHere, calling, canSay, canServe, setUp, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { useEnd } from '../ui/end';
import { HearRound } from '../ui/hear';
import { ClockIcon, GearIcon, SpeakerIcon, WatchIcon } from '../ui/icons';
import { Compared, Go, Round, Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Playing, Setting } from '../ui/matchup';
import { MenuCapsule } from '../ui/menu';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { Result } from '../ui/result';
import { SpeakerCapsule, useSpeaker } from '../ui/speaker';
import { useColours, useType, useBig } from '../ui/theme';
import { clockOf } from '../when';
import Toss from './Toss';

const LARGEST = { phone: [54, 40], closed: [48, 36], tall: [52, 44], open: [66, 52], low: [32, 28] }; // names, in singles and in doubles

// what stands in the way of the Watch, or null
function watchTrouble() {
  if (previewScreen) return null;
  const w = watch();
  if (!w.paired) return 'Pair an Apple Watch with this iPhone to keep score.';
  if (!w.installed) return 'Install Umpire on Apple Watch, in the Watch app.';
  return null;
}
function useWatch() {
  const [trouble, setTrouble] = useState(watchTrouble);
  useEffect(() => {
    const look = () => setTrouble(watchTrouble());
    // paired or installed while the app was away, or a moment after it opened
    const later = setTimeout(look, 1500);
    const sub = AppState.addEventListener('change', (now) => { if (now === 'active') look(); });
    return () => { clearTimeout(later); sub.remove(); };
  }, []);
  return trouble;
}

let asked = false; // who is playing, since the app opened: a match can be played without names

// For somebody new, in place of a last match.
function Welcome({ go, inCloud, restore }) {
  const C = useColours();
  const line = (Icon, title, detail) => <Row key={title} left={<View style={s.icon}><Icon size={26} color={C.you} /></View>} title={title} detail={detail} label={`${title}. ${detail}`} />;
  return (
    <Rows>
      {inCloud ? <Row title={`Restore ${inCloud} ${inCloud === 1 ? 'Match' : 'Matches'} from iCloud`} step onPress={restore} /> : null}
      {line(WatchIcon, 'Score on Apple Watch', 'Tap whoever won the point.')}
      {line(SpeakerIcon, 'Hear every call', 'This iPhone calls the score out loud.')}
      {line(ClockIcon, 'Look back on it', 'Each match is kept, with its numbers and a reel.')}
      <Row title="See a Sample Match" step opens onPress={() => go('match', TRIAL)} />
    </Rows>
  );
}

function SoFar({ match, most, tight, moments }) {
  const T = useType();
  const stats = statsFor(match);
  const names = sideLabels(match.setup);
  if (!stats) return <Panel style={s.note}><Tx style={T.say}>Each point shows here as it’s played on Apple Watch.</Tx></Panel>;
  const told = moments ? momentsOf(match, stats) : [];
  return (
    <View style={s.parts}>
      <Section title="So far"><Panel>{tellingOf(stats).slice(0, most).map((r, i) => <React.Fragment key={r.title}>{i ? <Rule inset /> : null}<Compared {...r} names={names} tight={tight} /></React.Fragment>)}</Panel></Section>
      {told.length ? <Section title="Moments"><Rows>{told.map((m) => <Row key={m.label} title={m.label} detail={m.line} value={m.big} />)}</Rows></Section> : null}
    </View>
  );
}

export default function New({ go }) {
  const T = useType();
  const sh = useShape();
  const { match, matches, people, says, setup, warm } = useUmpire();
  const trouble = useWatch();
  const stopped = useStopped();
  const heard = useSpeaker();
  const { live: followed } = useAccount();
  const { waiting: inCloud, restore } = useBackup();
  const trying = useHearing();
  useEffect(() => stopHearing, []);
  const silent = stopped ? linesFor(setup, says).find((l) => l.own[1] && !canSay(l.words)) : null;
  const unsaid = silent ? silent.own[1] : null;
  const [toss, setToss] = useState(null);
  const [coin, setCoin] = useState(previewMenu === 'coin');
  const live = match && !isOver(match) ? match : null;
  const [end, asking] = useEnd(live);
  const following = !!live && followed === live.id;
  const { kind, pad, h, mid } = sh;
  const pairs = setup.kind === 'doubles';
  const [left, right] = [usePaneWidth(true, false), usePaneWidth(true, true)];

  const change = (next) => setUp({ ...setup, ...next });
  const choose = (at = null) => { asked = true; go('who', at); };
  const pickServe = (id) => { const x = servePicked(id); if (!x) { setCoin(true); return; } setToss(null); change(x); };
  const start = () => { begin(setup, toss); setToss(null); go('board'); };

  // as tall as its half of an open Duo, else as its words are
  const head = pad.t + 61;
  const tall = kind === 'open' ? h - head - pad.b : kind === 'tall' ? mid - head - 30 : kind === 'phone' ? 268 : 0;
  const card = live
    ? <Playing match={live} warm={!!warm} w={left} onPress={() => go('board')} tall={kind === 'open' || kind === 'tall' ? tall : 0} line={kind === 'open' ? h - head - pad.b - 250 : kind === 'phone' ? 190 : kind === 'closed' ? 160 : 0} short={kind === 'low'} />
    : <Setting {...{ setup, matches, choose }} w={left} most={LARGEST[kind][pairs ? 1 : 0]} apart={kind === 'tall' || kind === 'low'} tall={tall} />;

  const under = useBig() || right < 330;
  const half = under ? right : (right - 10) / 2;
  const chooses = (
    <View style={s.under}>
      <View style={under ? s.under : s.beside}>
        <MenuCapsule name="serve" title={serveIn(setup, setup.first, half - 52)} ball items={serveItems(setup, setup.first)} onPick={pickServe} label={`${serveWords(setup, setup.first)} first`} style={under ? null : s.half} />
        <MenuCapsule name="format" title={lengthWords(setup)} arrows items={formatItems(setup)} onPick={(id) => change(formatPicked(setup, id))} label={`The match: ${formatWords(setup.format)}`} style={under ? null : s.half} />
      </View>
      {heard ? (
        <View style={s.beside}>
          <View style={s.half}><SpeakerCapsule to={heard} w={right - 60} /></View>
          <HearRound of={trying && trying.id === 'speaker' ? trying : null} title="the umpire" onPress={() => hear('speaker', sampleOf(says, [...setup.players.flat(), ...people].find(canServe)).recordings)} />
        </View>
      ) : null}
    </View>
  );
  // as many of the last matches as there is room for
  const last = matches.slice(0, kind === 'open' ? 3 : kind === 'tall' ? 2 : kind === 'phone' && !pairs && h > (heard ? 900 : 780) ? 2 : 1);
  const rest = live ? (
    <View style={s.parts}>
      <Rows>
        <SwitchRow title="Call the Score" detail="With iPhone locked or another app open, too." value={calling()} onChange={callHere} />
        {live.until ? <Row title="Court Time" value={`Until ${clockOf(live.until)}`} /> : null}
        <Row title="Follow Live" detail="A link to watch the score." value={following ? 'On' : null} opens onPress={() => go('link', live.id)} label={`Follow live${following ? ', on' : ''}`} />
      </Rows>
      <SoFar match={live} most={kind === 'open' ? 6 : 3} tight={right < 330} moments={kind === 'open'} />
    </View>
  ) : (
    <View style={s.parts}>
      {trouble ? <Rows><Row left={<View style={s.icon}><WatchIcon size={26} /></View>} title={trouble} /></Rows> : null}
      {chooses}
      {nobody(setup) && !asked ? null : <Rows><Row title="Court Time" value={setup.until ? `Until ${clockOf(setup.until)}` : 'Off'} opens onPress={() => go('court')} /></Rows>}
      {unsaid ? <Rows><Row left={<View style={s.icon}><SpeakerIcon size={26} /></View>} title={`The umpire can’t say ${unsaid}`} detail={STOPPED[stopped]} opens onPress={() => (['none', 'refused'].includes(stopped) ? go('connect', 'elevenlabs') : go('names'))} /></Rows> : null}
      {last.length ? <Section title={last.length > 1 ? 'Recent matches' : 'Last match'}><Panel>{last.map((m, i) => <React.Fragment key={m.id}>{i ? <Rule inset /> : null}<Result match={m} tight={right < 300} onPress={() => go('match', m.id)} /></React.Fragment>)}</Panel></Section> : <Welcome go={go} inCloud={inCloud} restore={restore} />}
    </View>
  );
  // two of a width, or where there is little each as wide as its words
  const foot = kind === 'low' ? s.words : s.half;
  const button = live ? <View style={s.feet}><Go plain title="End Match" onPress={end} style={foot} /><Go title="Scoreboard" onPress={() => go('board')} style={foot} /></View>
    : nobody(setup) && !asked ? <Go title="Choose Players" onPress={() => choose()} />
    : <Go title={kind === 'low' ? 'Start on Watch' : 'Start on Apple Watch'} icon={WatchIcon} onPress={start} disabled={!!trouble} />;
  return (
    <>
      <Page
        title={live ? 'Playing Now' : 'New Match'}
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
        foot={button}
      />
      {coin ? <Toss setup={setup} onClose={() => setCoin(false)} onChosen={(won, does) => { setCoin(false); setToss({ won, serve: does }); change({ server: does ? won : 1 - won, first: null }); }} /> : null}
      {asking}
    </>
  );
}

const s = StyleSheet.create({
  parts: { gap: 24 },
  beside: { flexDirection: 'row', gap: 10 },
  under: { gap: 12 },
  half: { flex: 1 },
  words: { flexGrow: 1 },
  feet: { flexDirection: 'row', gap: 10 },
  icon: { width: 32, alignItems: 'center' },
  note: { padding: 18 },
});
