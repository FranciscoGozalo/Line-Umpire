/* New Match, a step at a time, as The Tennis Broker's New Session is (Francisco, 27 December 2026: "The app should have a familiar journey
   like the tennis broker as in with steps before the match, one of them being the rules and configuration of the match etc"): who is
   playing (Who.js), then its rules, whose button starts it on Apple Watch, which keeps its score. The toss is part of the match itself
   (Opening.js). It starts with nobody in it each time but oneself (Home.js); what has been chosen, and the step it is at, are kept while something else
   is opened from it, and by a match called off before it began. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { linesFor } from '../core/ahead';
import { WARM } from '../core/score';
import { ruled, rules, warmUpFor } from '../core/setup';
import { STOPPED, useStopped } from '../names';
import { anyWarmUp, warmUpBehind, begin, canSay, setArm, setTwist, setUp, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { SpeakerIcon, WatchIcon } from '../ui/icons';
import { Journey } from '../ui/journey';
import { Go, Row, Rows, Rule } from '../ui/kit';
import { Body, useShape } from '../ui/page';
import { armRow, CourtTime, Lengths, switchRows, twistRow } from '../ui/rules';
import { StepRow } from '../ui/stepper';
import { useBig } from '../ui/theme';
import { Unfold } from '../ui/unfold';
import { useWatch, WatchRow } from '../ui/watch';
import Who from './Who';

const STEPS = ['Players', 'Rules', 'Start']; // the last is the match itself, as in The Tennis Broker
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
  const switches = (list) => switchRows(list, (id) => turn(id)());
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
          <Lengths of={setup} onPick={(id) => turn(id)()} />
        </View>
      )}
      right={(
        <View style={styles.parts}>
          {score.length ? <Rows>{switches(score)}</Rows> : null}
          <Panel>{switches(clock).map((row, i) => <React.Fragment key={row.key}>{row}{length(clock[i])}<Rule inset /></React.Fragment>)}<CourtTime until={setup.until} onPick={(until) => change({ until })} /></Panel>
          <Rows>
            {armRow(arm, () => setArm(!arm.on))}
            {twistRow(twist, () => setTwist(!twist.on))}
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
