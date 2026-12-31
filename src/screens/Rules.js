/* The rules of a match changed as it is played (Francisco, 31 December 2026: "i need to be able to change a match settings during the match
   itself"), or one that is over taken up again and played on, longer or as it was ("and also if needed reopen a closed one to continue if
   changes from 1 set to 3, that type of thing"). Everything stands as it does until the button; what is under the rules says where the match
   goes on from, or why they can't be had (core/rules.js). The Watch, which keeps the score, does it. */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { isOver } from '../core/match';
import { longer, rulesLine } from '../core/rules';
import { ruled, rules } from '../core/setup';
import { previewMenu } from '../preview';
import { useMatch } from '../shown';
import { changeRules, playOn, setArm, setTwist, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { WatchIcon } from '../ui/icons';
import { Go, Rows, Rule, SIDE, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { armRow, CourtTime, Lengths, switchRows, twistRow } from '../ui/rules';
import { themed, useType } from '../ui/theme';
import { useWatch, WatchRow } from '../ui/watch';
import { dayOf } from '../when';

const BEHIND = 'To change this, open the latest version of Umpire on Apple Watch.';

export default function Rules({ go, back, id }) {
  const T = useType();
  const s = useS();
  const { match: now, arm, twist, changes, rules: asked } = useUmpire();
  const { match: past } = useMatch(id);
  const trouble = useWatch();
  const live = !!now && now.id === id && !isOver(now) ? now : null;
  const match = live || past;
  // as it is played, or is already asked to be: what was over is offered longer
  const began = useRef(null);
  if (!began.current && match) began.current = { live: !!live, format: live ? (asked && asked.id === id ? asked.format : live.setup.format) : longer(match) || match.setup.format, until: live ? live.until || null : null, arm: arm.on, twist: twist.on };
  const from = began.current;
  // menu=one: a photograph is of it with that chosen
  const [format, setFormat] = useState(from && (previewMenu ? ruled(from, previewMenu).format : from.format));
  const [until, setUntil] = useState(from && from.until);
  const [armOn, setArmOn] = useState(arm.on);
  const [twistOn, setTwistOn] = useState(twist.on);
  // it was won, or ended, meanwhile
  const gone = !match || (from.live && !live);
  useEffect(() => { if (gone) back(); }, [gone]);
  if (gone) return null;
  const line = rulesLine(match, format);
  const why = !line.can && line.words && (!live || JSON.stringify(format) !== JSON.stringify(live.setup.format));
  const turn = (one) => setFormat(ruled({ format }, one).format);
  const { score, clock } = rules({ format });
  const timed = clock.filter((x) => x.id === 'timed');
  const other = { until: until !== from.until, arm: armOn !== arm.on, twist: twistOn !== twist.on };
  const behind = changes === false;
  const can = !trouble && !behind && (live ? line.can || (!why && (other.until || other.arm || other.twist)) : line.can);
  const words = behind ? BEHIND : line.words; // always there, right under how long it is: a button that can't be used never goes without its why
  const save = () => {
    if (!live) { playOn(id, format); go('board', null, true); return; }
    if (other.arm) setArm(armOn);
    if (other.twist) setTwist(twistOn);
    if (line.can || other.until) changeRules({ format, ...(other.until ? { until } : null) });
    back();
  };
  const switches = switchRows([...score, ...timed], turn);
  const watched = live ? [armRow({ ...arm, on: armOn }, () => setArmOn(!armOn)), twistRow({ ...twist, on: twistOn }, () => setTwistOn(!twistOn))].filter(Boolean) : [];
  return (
    <Page
      title={live ? 'Match Rules' : 'Play On'}
      bar={live ? null : dayOf(id)}
      onBack={back}
      near
      footRight
      left={(
        <View style={styles.parts}>
          {trouble ? <Rows><WatchRow words={trouble} /></Rows> : null}
          <View style={styles.told}>
            <Lengths of={{ format }} onPick={turn} />
            {words ? <Tx style={[T.soft, s.words, (why || behind) && s.why]} accessibilityLiveRegion="polite">{words}</Tx> : null}
          </View>
        </View>
      )}
      right={(
        <View style={styles.parts}>
          {switches.length || live ? (
            <Panel>
              {switches.map((row, i) => <React.Fragment key={row.key}>{i ? <Rule inset /> : null}{row}</React.Fragment>)}
              {live ? <>{switches.length ? <Rule inset /> : null}<CourtTime until={until} onPick={setUntil} /></> : null}
            </Panel>
          ) : null}
          {watched.length ? <Rows>{watched}</Rows> : null}
        </View>
      )}
      foot={<Go title={live ? 'Save' : 'Play On'} icon={live ? null : WatchIcon} disabled={!can} onPress={save} />}
    />
  );
}

const styles = StyleSheet.create({ parts: { gap: 18 }, told: { gap: 10 } });
const useS = themed((C) => StyleSheet.create({ words: { marginHorizontal: SIDE }, why: { color: C.ink } }));
