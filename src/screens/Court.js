/* When the court is booked to, for the next match: with ten minutes to go, with five, and as it is up, Apple Watch taps the wrist and the
   umpire says so (Court Time). It can be put in or changed on the Watch as they play. */
import React, { useState } from 'react';
import { have } from '../../modules/umpire';
import { courtTimes } from '../core/match';
import { setUp, useUmpire } from '../umpire';
import { Row, Rows, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useType } from '../ui/theme';
import { clockOf } from '../when';

const SAID = have(['left_10', 'left_5']).size === 2; // whether this build has the two lines recorded

export default function Court({ back }) {
  const T = useType();
  const { setup } = useUmpire();
  const [times] = useState(() => { const all = courtTimes(); return !setup.until || all.includes(setup.until) ? all : [setup.until, ...all].sort((a, b) => a - b); });
  const pick = (until) => () => { setUp({ ...setup, until }); back(); };
  return (
    <Page
      title="Court Time"
      onBack={back}
      left={<Tx style={T.say}>{`When is the court booked until? With ten minutes to go, with five, and as it’s up, Apple Watch taps your wrist${SAID ? ' and the umpire says so' : '. The umpire calls time as it’s up'}.`}</Tx>}
      right={(
        <Rows>
          <Row title="Off" ticked={!setup.until} onPress={pick(null)} />
          {times.map((at) => <Row key={at} title={clockOf(at)} ticked={setup.until === at} onPress={pick(at)} label={`Until ${clockOf(at)}`} />)}
        </Rows>
      )}
    />
  );
}
