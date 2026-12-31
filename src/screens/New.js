/* New Match, a step at a time, as The Tennis Broker's New Session is (Francisco, 27 December 2026: "The app should have a familiar journey
   like the tennis broker as in with steps before the match, one of them being the rules and configuration of the match etc"): who is
   playing (Who.js), then its rules, whose button starts it on Apple Watch, which keeps its score. The toss is part of the match itself
   (Opening.js). It starts with nobody in it each time (Home.js); what has been chosen, and the step it is at, are kept while something else
   is opened from it, and by a match called off before it began. */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { linesFor } from '../core/ahead';
import { courtTimes } from '../core/match';
import { WARM } from '../core/score';
import { lengths, ruled, rules, warmUpFor } from '../core/setup';
import { STOPPED, useStopped } from '../names';
import { previewMenu } from '../preview';
import { anyWarmUp, warmUpBehind, begin, canSay, setArm, setTwist, setUp, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { SpeakerIcon, WatchIcon } from '../ui/icons';
import { Journey } from '../ui/journey';
import { Go, Row, Rows, Rule, SwitchRow, Tx } from '../ui/kit';
import { Body, useShape } from '../ui/page';
import { StepRow } from '../ui/stepper';
import { themed, useBig, useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';
import { Unfold } from '../ui/unfold';
import { useWatch, WatchRow } from '../ui/watch';
import { clockOf } from '../when';
import Who from './Who';

const STEPS = ['Players', 'Rules', 'Start']; // the last is the match itself, as in The Tennis Broker
/* A fault recorded with no hand on the Watch: it is the Watch's own option, set here too with the rest of how a match is played, and only
   where the Watch has it (core/arm.js). */
const ARM = 'On Apple Watch, raise your arm for a fault, and hold it up until you feel a tap.';
const TWIST = 'On Apple Watch, twist your wrist over and back twice, quickly, for an ace.';
// an arm is watched for only while the match is a workout there
const NO_ARM = 'Requires Match as a Workout, in Options on Apple Watch.';

/* When the court is booked to, if it is: with ten minutes to go, with five, and as it is up, Apple Watch taps the wrist and the umpire says
   so. The times open under the row. It can be put in or changed on the Watch as they play. */
function CourtTime({ until, onPick }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const [open, setOpen] = useState(previewMenu === 'court');
  const [times] = useState(() => { const all = courtTimes(); return !until || all.includes(until) ? all : [until, ...all].sort((a, b) => a - b); });
  const pick = (at) => () => { if (at !== until) tick(); onPick(at); setOpen(false); };
  const one = (at, words, label) => (
    <Pressable key={words} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: until === at }} onPress={pick(at)} style={({ pressed }) => [s.time, until === at && s.on, { opacity: pressed ? 0.5 : 1 }]}>
      <Tx maxFontSizeMultiplier={1.4} style={[T.body, T.num, until === at && { color: C.onLime, fontWeight: '600' }]}>{words}</Tx>
    </Pressable>
  );
  return (
    <>
      <Row title="Court Time" detail="Taps your wrist as it runs out." value={until ? clockOf(until) : 'Off'} onPress={() => setOpen(!open)} label={`Court Time, ${until ? `until ${clockOf(until)}` : 'off'}`} />
      <Unfold open={open}><View style={s.times} accessibilityRole="radiogroup" accessibilityLabel="The court is booked until">{one(null, 'Off', 'Off')}{times.map((at) => one(at, clockOf(at), `Until ${clockOf(at)}`))}</View></Unfold>
    </>
  );
}

function Rules({ setup, change, go, back, start }) {
  const { says, arm, twist, minutes } = useUmpire();
  const low = useShape().kind === 'low';
  const trouble = useWatch();
  const stopped = useStopped();
  const silent = stopped ? linesFor(setup, says).find((l) => l.own[1] && !canSay(l.words)) : null;
  const unsaid = silent ? silent.own[1] : null;
  const big = useBig(); // too tall then to stand above the fold
  const { score, clock } = rules(setup, anyWarmUp({ minutes }), warmUpBehind({ minutes }));
  const turn = (id) => () => change(ruled(setup, id));
  const switches = (list) => list.map((x) => <SwitchRow key={x.id} title={x.name} detail={x.detail} value={x.on} onChange={turn(x.id)} />);
  // how long the warm-up is opens under it as it is turned on
  const length = ({ on, minutes: n }) => (n ? <Unfold open={on}><Rule inset /><StepRow title="Length" label="Warm-Up Length" value={n} least={WARM.least} most={WARM.most} shown={`${n} min`} said={n === 1 ? '1 minute' : `${n} minutes`} onChange={(to) => change(warmUpFor(setup, to))} /></Unfold> : null);
  return (
    <Body
      title={low ? null : 'The Rules'}
      onBack={back}
      near
      over={!big}
      footRight
      left={(
        <View style={styles.parts}>
          {trouble ? <Rows><WatchRow words={trouble} /></Rows> : null}
          <Rows>{lengths(setup).map((x) => <Row key={x.id} title={x.name} ticked={x.on} onPress={turn(x.id)} />)}</Rows>
        </View>
      )}
      right={(
        <View style={styles.parts}>
          {score.length ? <Rows>{switches(score)}</Rows> : null}
          <Panel>{switches(clock).map((row, i) => <React.Fragment key={row.key}>{row}{length(clock[i])}<Rule inset /></React.Fragment>)}<CourtTime until={setup.until} onPick={(until) => change({ until })} /></Panel>
          <Rows>
            {arm.known ? <SwitchRow key="arm" title="Raised Arm" detail={arm.can ? ARM : NO_ARM} value={arm.can && arm.on} onChange={() => setArm(!arm.on)} disabled={!arm.can} /> : null}
            {twist.known ? <SwitchRow key="twist" title="Double Twist" detail={twist.can ? TWIST : NO_ARM} value={twist.can && twist.on} onChange={() => setTwist(!twist.on)} disabled={!twist.can} /> : null}
          </Rows>
          {unsaid ? <Rows><Row left={<View style={styles.icon}><SpeakerIcon size={26} /></View>} title={`The umpire can’t say ${unsaid}`} detail={STOPPED[stopped]} opens onPress={() => (['none', 'refused'].includes(stopped) ? go('connect', 'elevenlabs') : go('names'))} /></Rows> : null}
        </View>
      )}
      foot={<Go title={low ? 'Start on Watch' : 'Start on Apple Watch'} icon={WatchIcon} onPress={start} disabled={!!trouble} />}
    />
  );
}

export default function New({ go, back, id }) {
  const { setup } = useUmpire();
  const { step } = setup;
  const change = (next) => setUp({ ...setup, ...next });
  const to = (next) => change({ step: next });
  const before = () => (step ? to(0) : back());
  const start = () => { begin(setup); go('board', null, true); };
  return (
    <Journey steps={STEPS} at={step} onBack={before}>
      <Who tapped={id} back={before} on={() => to(1)} />
      <Rules {...{ setup, change, go, start }} back={before} />
    </Journey>
  );
}

const styles = StyleSheet.create({
  parts: { gap: 18 },
  icon: { width: 36, alignItems: 'center' },
});
const useS = themed((C) => StyleSheet.create({
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 18, paddingBottom: 16 },
  time: { minWidth: 76, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fill },
  on: { backgroundColor: C.lime },
}));
