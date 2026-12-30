/* A match that has begun and has yet to be played (Francisco, 27 December 2026: "Shouldn't toss a coin be part of the match itself?"; "Warm
   up is before toss"), in the scoreboard's place, on iPhone as on Apple Watch, whichever is nearer: its warm-up, if it has one, with the
   speaker to connect meanwhile; then who serves first, by the coin or by tapping whoever it is; and after a toss, once they are in their
   places, play. What is said here the Watch does (umpire.js opening), and what is said there is shown here. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { asks, formatWords, playNames, sampleOf, sideLabels } from '../core/match';
import { WARM, warmFor } from '../core/score';
import { serverPicked, servers } from '../core/setup';
import { hear, stopHearing, useHearing } from '../hearing';
import { previewMenu } from '../preview';
import { canServe, nudge, opening, setSound, useUmpire } from '../umpire';
import { Card } from '../ui/card';
import { HearRound } from '../ui/hear';
import { FlagIcon, SpeakerIcon } from '../ui/icons';
import { Disc, Go, oneLine, Row, Rows, Section, Tx } from '../ui/kit';
import { Head, Setting } from '../ui/matchup';
import { Page, usePaneWidth, useShape } from '../ui/page';
import { SpeakerCapsule, useSpeaker } from '../ui/speaker';
import { LINE } from '../ui/shape';
import { Stepper } from '../ui/stepper';
import { useColours, useType } from '../ui/theme';
import { clockOf } from '../when';
import Toss from './Toss';

const LARGEST = { phone: [46, 36], closed: [44, 34], tall: [52, 44], open: [66, 52], low: [32, 28] }; // names, in singles and in doubles

// How much of the warm-up is left, in seconds, drawn again each of them; then none, until somebody ends it.
function useLeft(until) {
  const left = Math.ceil((until - Date.now()) / 1000);
  const [, tick] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const next = setTimeout(() => tick((n) => n + 1), Math.max(50, until - Date.now() - (left - 1) * 1000));
    return () => clearTimeout(next);
  });
  return Math.max(0, left);
}
// "4:32", then Time. room: the height it is given, whatever its size, with the keys' own once they are gone: what is under it stays put
function Left({ until, size, room }) {
  const C = useColours(); // the card's own: it is asked for within it
  const left = useLeft(until);
  const words = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Time';
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={left ? `Warm-up, ${words} left` : 'Time'} style={{ height: room + (left ? 0 : 44), justifyContent: 'center' }}>
      <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={{ color: C.you, fontSize: size, lineHeight: Math.round(size * LINE), fontWeight: '600', letterSpacing: -size * 0.045, fontVariant: ['tabular-nums'] }}>{words}</Tx>
    </View>
  );
}
/* When it is over, by the clock on the wall, between the two keys that make it a minute shorter or longer as it runs (Francisco, 30 December 2026:
   "Allow the warm-up to be increased and reduced after the warm up is already running like the tennis broker does, saying when its due to finish
   (time wise too)"); and under it what a key does, then what they have come to, as The Tennis Broker's clocks say it (ui/ClockKeys.js there). None of
   it once its time is up. */
function Ends({ warm }) {
  const T = useType();
  const { minutes } = useUmpire();
  const left = useLeft(warm.until);
  const whole = Math.floor(left / 60);
  const [at, by] = [clockOf(warm.until), warm.added || 0];
  if (!left) return null;
  const when = <Tx {...oneLine(0.75)} maxFontSizeMultiplier={1.2} style={[T.head, T.num]}>{`Ends ${at}`}</Tx>;
  if (!minutes) return <View style={s.ends}>{when}</View>;
  return (
    <Stepper label="Warm-up clock" value={whole} least={WARM.least} most={WARM.clock} said={`Ends at ${at}`} onChange={(to) => nudge(to - whole)}>
      <View style={s.when}>
        {when}
        <Tx maxFontSizeMultiplier={1.2} numberOfLines={1} style={T.foot}>{by ? `${Math.abs(by)} min ${by > 0 ? 'added' : 'shorter'}` : '1 min each'}</Tx>
      </View>
    </Stepper>
  );
}
function Clock({ warm, setup, w, tall, low }) {
  const size = (figures) => Math.min(low ? 84 : tall ? tall * 0.5 : 130, 170, Math.floor((w - 50) / figures));
  return (
    <Card style={[s.card, { minHeight: tall }]}>
      <Head left={sideLabels(setup).join(' v ')} right={formatWords(setup.format).split(' · ')[0]} />
      {/* one size from its start to its end, though there is a figure fewer from 9:59; and in the larger one's room, for the keys not to move
          from under a finger as it is made ten minutes long */}
      <View style={s.clock}>
        <Left until={warm.until} size={size(warmFor(setup.format) + (warm.added || 0) > 9 ? 3.1 : 2.4)} room={Math.round(size(2.4) * LINE)} />
        <Ends warm={warm} />
      </View>
    </Card>
  );
}

// The speaker the umpire will be heard from, and a line to set its volume by.
function Speaker({ names, w }) {
  const { says, people } = useUmpire();
  const to = useSpeaker();
  const trying = useHearing();
  useEffect(() => stopHearing, []);
  if (!to) return null;
  return (
    <View style={s.beside}>
      <View style={s.half}><SpeakerCapsule to={to} w={w - 60} /></View>
      <HearRound of={trying && trying.id === 'speaker' ? trying : null} title="the umpire" onPress={() => hear('speaker', sampleOf(says, [...names, ...people].find(canServe)).recordings)} />
    </View>
  );
}

const several = (setup, side) => (setup.kind === 'doubles' && /&/.test(sideLabels(setup)[side])) || ['You', 'Us', 'Them'].includes(sideLabels(setup)[side]);
const spoken = (setup, side) => ({ Us: 'We', Them: 'They' }[sideLabels(setup)[side]] || sideLabels(setup)[side]);

export default function Opening({ match, warm, home, end }) {
  const { matches, sound } = useUmpire();
  const { kind, pad, h, mid } = useShape();
  const [coin, setCoin] = useState(previewMenu === 'coin');
  const [left, right] = [usePaneWidth(true, false), usePaneWidth(true, true)];
  const { setup, waits, toss } = match;
  // tossed on the Watch meanwhile, or said there who serves
  useEffect(() => { if (waits !== 'server') setCoin(false); }, [waits]);
  const low = kind === 'low';
  // as tall as its half of an open Duo, else as its words are
  const tall = kind === 'open' ? h - pad.t - 115 - pad.b : kind === 'tall' ? mid - pad.t - 115 - 30 : 0;
  const pair = asks(match); // after a toss, whose two it is still between
  const choosing = waits === 'server' || pair != null;
  const said = toss ? `${spoken(setup, toss.won)} won the toss and chose to ${toss.serve ? 'serve' : 'receive'}.` : null;
  const page = warm ? {
    title: 'Warm-Up',
    left: <Clock warm={warm} setup={setup} w={left} tall={tall} low={low} />,
    foot: <Go title="End Warm-Up" onPress={() => opening({ warm: true })} />,
  } : {
    title: choosing ? 'Who Serves First?' : 'Ready to Play?',
    left: <Setting {...{ setup, matches }} serves={choosing ? null : setup.server} w={left} most={LARGEST[kind][setup.kind === 'doubles' ? 1 : 0]} apart={kind === 'tall' || low} tall={tall} />,
    foot: choosing ? null : <Go title="Play" onPress={() => opening({ play: true })} />,
  };
  return (
    <>
      <Page
        {...page}
        title={low ? null : page.title}
        onBack={home}
        shut="Close the Scoreboard"
        near
        over
        footRight
        actions={[
          { icon: SpeakerIcon, picture: { muted: !sound }, label: sound ? 'Turn iPhone’s Calls Off' : 'Turn iPhone’s Calls On', short: sound ? 'Calls On' : 'Calls Off', onPress: () => setSound(!sound) },
          { icon: FlagIcon, label: 'End Match', onPress: end },
        ]}
        right={(
          <View style={s.parts}>
            {warm ? null : choosing ? (
              <Section footer={said}>
                <Rows>
                  {waits === 'server' ? <Row title="Toss a Coin" step opens left={<View style={s.coin} />} onPress={() => setCoin(true)} /> : null}
                  {servers(setup).filter((x) => pair == null || x.side === pair).map((x) => <Row key={x.id} title={x.name} left={<Disc name={x.name} side={x.side} />} onPress={() => opening(serverPicked(x.id))} label={`${x.name} serves first`} />)}
                </Rows>
              </Section>
            ) : (
              <Section footer={said}>
                <Rows><Row title={`${spoken(setup, setup.server)} ${several(setup, setup.server) ? 'serve' : 'serves'} first`} left={<Disc name={sideLabels(setup)[setup.server]} side={setup.server} />} /></Rows>
              </Section>
            )}
            <Speaker names={playNames(setup).flat()} w={right} />
          </View>
        )}
      />
      {coin && waits === 'server' ? <Toss setup={setup} onClose={() => setCoin(false)} onChosen={(won, serve) => { setCoin(false); opening({ toss: { won, serve } }); }} /> : null}
    </>
  );
}

const s = StyleSheet.create({
  parts: { gap: 18 },
  card: { paddingHorizontal: 22, paddingTop: 16, paddingBottom: 15 },
  clock: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  ends: { height: 44, justifyContent: 'center' }, // as tall as the keys are
  when: { flexBasis: 148, flexShrink: 1, alignItems: 'center' }, // the keys stand where they are whatever the time, and within a narrow card
  beside: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  coin: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#D5DAD7', borderWidth: 3, borderColor: '#F1F4F2', boxShadow: '0 0 0 1px rgba(15, 21, 18, 0.18)' }, // the silver one it is (ui/coin.js)
});
