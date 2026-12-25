/* Everyone who has played a match kept here, whoever played last first, each opening their own page. */
import React, { useMemo } from 'react';
import { playersOf } from '../core/players';
import { useUmpire } from '../umpire';
import { Disclosure } from '../ui/icons';
import { Group, Row, Rows, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useType } from '../ui/theme';

export const wonWords = ({ played, won }) => `Won ${won} of ${played}`;

export default function Players({ go, back }) {
  const T = useType();
  const { matches } = useUmpire();
  const all = useMemo(() => playersOf(matches), [matches]);
  return (
    <Page title="Players" onBack={back}>
      {all.length ? (
        <Group footer="From the matches kept on this iPhone. A player is known by the name typed on Apple Watch.">
          <Rows>{all.map((p) => <Row key={p.name.toLowerCase()} title={p.name} value={wonWords(p)} chevron={<Disclosure />} onPress={() => go('player', p.name)} />)}</Rows>
        </Group>
      ) : <Tx style={T.sub}>Type the players’ names as a match starts on Apple Watch, and how each of them plays is kept here.</Tx>}
    </Page>
  );
}
