/* New Match, a step at a time, as The Tennis Broker's New Session is (Francisco, 27 December 2026: "The app should have a familiar journey
   like the tennis broker as in with steps before the match, one of them being the rules and configuration of the match etc"): who is
   playing (Who.js), its rules, and who serves first, by hand or by the coin, with the speaker it will be called from. Its last button
   begins it on Apple Watch, which keeps its score. It starts with nobody in it each time (Home.js); what has been chosen, and the step it
   is at, are kept while something else is opened from it, and by a match called off before it began. */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { linesFor } from '../core/ahead';
import { courtTimes, sampleOf, sideLabels } from '../core/match';
import { lengths, ruled, rules, serverPicked, servers } from '../core/setup';
import { hear, stopHearing, useHearing } from '../hearing';
import { STOPPED, useStopped } from '../names';
import { previewMenu } from '../preview';
import { begin, canSay, canServe, setUp, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { HearRound } from '../ui/hear';
import { SpeakerIcon, WatchIcon } from '../ui/icons';
import { Journey } from '../ui/journey';
import { Disc, Go, Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Setting } from '../ui/matchup';
import { Body, usePaneWidth, useShape } from '../ui/page';
import { SpeakerCapsule, useSpeaker } from '../ui/speaker';
import { themed, useBig, useColours, useType } from '../ui/theme';
import { useWatch, WatchRow } from '../ui/watch';
import { clockOf } from '../when';
import Toss from './Toss';
import Who from './Who';

const STEPS = ['Players', 'Rules', 'Start'];
const LARGEST = { phone: [46, 36], closed: [44, 34], tall: [52, 44], open: [66, 52], low: [32, 28] }; // names, in singles and in doubles

/* When the court is booked to, if it is: with ten minutes to go, with five, and as it is up, Apple Watch taps the wrist and the umpire says
   so. The times open under the row. It can be put in or changed on the Watch as they play. */
function CourtTime({ until, onPick }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const [open, setOpen] = useState(previewMenu === 'court');
  const [times] = useState(() => { const all = courtTimes(); return !until || all.includes(until) ? all : [until, ...all].sort((a, b) => a - b); });
  const pick = (at) => () => { onPick(at); setOpen(false); };
  const one = (at, words, label) => (
    <Pressable key={words} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: until === at }} onPress={pick(at)} style={({ pressed }) => [s.time, until === at && s.on, { opacity: pressed ? 0.5 : 1 }]}>
      <Tx maxFontSizeMultiplier={1.4} style={[T.body, T.num, until === at && { color: C.onLime, fontWeight: '600' }]}>{words}</Tx>
    </Pressable>
  );
  return (
    <>
      <Row title="Court Time" detail="Taps your wrist as it runs out." value={until ? clockOf(until) : 'Off'} onPress={() => setOpen(!open)} label={`Court Time, ${until ? `until ${clockOf(until)}` : 'off'}`} />
      {open ? <View style={s.times} accessibilityRole="radiogroup" accessibilityLabel="The court is booked until">{one(null, 'Off', 'Off')}{times.map((at) => one(at, clockOf(at), `Until ${clockOf(at)}`))}</View> : null}
    </>
  );
}

function Rules({ setup, change, back, on }) {
  const low = useShape().kind === 'low';
  const big = useBig(); // too tall then to stand above the fold
  const { score, clock } = rules(setup);
  const turn = (id) => () => change(ruled(setup, id));
  const switches = (list) => list.map((x) => <SwitchRow key={x.id} title={x.name} detail={x.detail} value={x.on} onChange={turn(x.id)} />);
  return (
    <Body
      title={low ? null : 'The Rules'}
      onBack={back}
      near
      over={!big}
      footRight
      left={<Rows>{lengths(setup).map((x) => <Row key={x.id} title={x.name} ticked={x.on} onPress={turn(x.id)} />)}</Rows>}
      right={(
        <View style={styles.parts}>
          {score.length ? <Rows>{switches(score)}</Rows> : null}
          <Panel>{switches(clock).map((row) => <React.Fragment key={row.key}>{row}<Rule inset /></React.Fragment>)}<CourtTime until={setup.until} onPick={(until) => change({ until })} /></Panel>
        </View>
      )}
      foot={<Go title="Continue" onPress={on} />}
    />
  );
}

function Start({ setup, change, go, back, choose, toss, setToss, onCoin, start }) {
  const { matches, people, says } = useUmpire();
  const { kind, pad, h, mid } = useShape();
  const trouble = useWatch();
  const stopped = useStopped();
  const speaker = useSpeaker();
  const trying = useHearing();
  useEffect(() => stopHearing, []);
  const [left, right] = [usePaneWidth(true, false), usePaneWidth(true, true)];
  const silent = stopped ? linesFor(setup, says).find((l) => l.own[1] && !canSay(l.words)) : null;
  const unsaid = silent ? silent.own[1] : null;
  const labels = sideLabels(setup);
  const pick = (id) => () => {
    const next = serverPicked(id);
    // which of the pair the coin gave it to, or somebody else after all
    if (toss && next.server !== setup.server) setToss(null);
    change(next);
  };
  const low = kind === 'low';
  // as tall as its half of an open Duo, else as its words are
  const tall = kind === 'open' ? h - pad.t - 115 - pad.b : kind === 'tall' ? mid - pad.t - 115 - 30 : 0;
  const pair = toss && setup.first == null && servers(setup, null, true).every((x) => !x.on);
  return (
    <Body
      title={low ? null : 'Who Serves First?'}
      onBack={back}
      near
      over
      footRight
      left={<Setting {...{ setup, matches, choose }} w={left} most={LARGEST[kind][setup.kind === 'doubles' ? 1 : 0]} apart={kind === 'tall' || low} tall={tall} />}
      right={(
        <View style={styles.parts}>
          <Section footer={toss ? `${labels[toss.won]} won the toss and chose to ${toss.serve ? 'serve' : 'receive'}.${pair ? ' Apple Watch asks which of the pair begins, or choose here.' : ''}` : null}>
            <Rows>
              <Row title="Toss a Coin" step opens left={<View style={styles.coin} />} onPress={onCoin} />
              {servers(setup, setup.first, !!toss).map((x) => <Row key={x.id} title={x.name} left={<Disc name={x.name} side={x.side} />} ticked={x.on} onPress={pick(x.id)} label={`${x.name} serves first`} />)}
            </Rows>
          </Section>
          {speaker ? (
            <View style={styles.beside}>
              <View style={styles.half}><SpeakerCapsule to={speaker} w={right - 60} /></View>
              <HearRound of={trying && trying.id === 'speaker' ? trying : null} title="the umpire" onPress={() => hear('speaker', sampleOf(says, [...setup.players.flat(), ...people].find(canServe)).recordings)} />
            </View>
          ) : null}
          {unsaid ? <Rows><Row left={<View style={styles.icon}><SpeakerIcon size={26} /></View>} title={`The umpire can’t say ${unsaid}`} detail={STOPPED[stopped]} opens onPress={() => (['none', 'refused'].includes(stopped) ? go('connect', 'elevenlabs') : go('names'))} /></Rows> : null}
          {trouble ? <Rows><WatchRow words={trouble} /></Rows> : null}
        </View>
      )}
      foot={<Go title={low ? 'Start on Watch' : 'Start on Apple Watch'} icon={WatchIcon} onPress={start} disabled={!!trouble} />}
    />
  );
}

export default function New({ go, back, id }) {
  const { setup } = useUmpire();
  const { step } = setup;
  const [toss, setToss] = useState(null);
  const [coin, setCoin] = useState(previewMenu === 'coin');
  const [tapped, setTapped] = useState(id); // the seat to fill, once a name has been tapped on the last step
  const change = (next) => setUp({ ...setup, ...next });
  const to = (next) => change({ step: next });
  const before = () => { if (step) { setTapped(null); to(step - 1); } else back(); };
  const on = () => to(step + 1);
  const start = () => { begin(setup, toss); go('board', null, true); };
  return (
    <>
      <Journey steps={STEPS} at={step} onBack={before}>
        <Who tapped={tapped} back={before} on={on} />
        <Rules {...{ setup, change, on }} back={before} />
        <Start {...{ setup, change, go, toss, setToss, start }} back={before} choose={(seat) => { setTapped(seat); to(0); }} onCoin={() => setCoin(true)} />
      </Journey>
      {coin ? <Toss setup={setup} onClose={() => setCoin(false)} onChosen={(won, does) => { setCoin(false); setToss({ won, serve: does }); change({ server: does ? won : 1 - won, first: null }); }} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  parts: { gap: 18 },
  beside: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  icon: { width: 36, alignItems: 'center' },
  coin: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#D5DAD7', borderWidth: 3, borderColor: '#F1F4F2', boxShadow: '0 0 0 1px rgba(15, 21, 18, 0.18)' }, // the silver one it is (ui/coin.js)
});
const useS = themed((C) => StyleSheet.create({
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingBottom: 16 },
  time: { minWidth: 76, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  on: { backgroundColor: C.lime },
}));
