/* The ways into the sample matches and out of them again (src/sample.js). */
import React from 'react';
import { closeSample, openSample, useSample } from '../sample';
import { Row, Rows, Tx } from './kit';
import { useColours, useType } from './theme';
import { tick } from './touch';

// On a page with nothing of one's own to show yet: the page fills where it stands.
export const TrySample = () => <Row title="Try Sample Matches" step onPress={() => { tick(); openSample(); }} />;

/* What stands first on each of the app's places while they are open (page.js), so that nobody takes them for their own; and the way out. */
export function SampleNote() {
  const C = useColours();
  const T = useType();
  if (!useSample()) return null;
  return (
    <Rows>
      <Row
        title="Sample Matches"
        detail="Made-up players and scores."
        right={<Tx style={[T.body, { color: C.you, fontWeight: '500' }]}>Close</Tx>}
        onPress={() => { tick(); closeSample(); }}
        label="Close the sample matches. Their players and scores are made up."
      />
    </Rows>
  );
}
