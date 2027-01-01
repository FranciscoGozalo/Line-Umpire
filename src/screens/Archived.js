/* The matches put away (core/archive.js), from History's row that counts them: each opened with a tap as it is there, put back with a swipe to the
   right, as it was archived, and deleted with one to the left. With the last of them put back there is nothing to show, so it goes back. */
import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { resultOf } from '../core/match';
import { archiveMatch, forget, useShown } from '../shown';
import { Panel } from '../ui/card';
import { Tx } from '../ui/kit';
import { Page, usePaneWidth } from '../ui/page';
import { Result } from '../ui/result';
import { useSwipeList } from '../ui/swipeList';
import { useType } from '../ui/theme';

export default function Archived({ go, back }) {
  const T = useType();
  const { away } = useShown();
  const tight = usePaneWidth(false) < 300;
  useEffect(() => { if (!away.length) back(); }, [!away.length]);
  const [rows, sheet] = useSwipeList({
    ruled: false,
    items: away,
    idOf: (m) => m.id,
    question: (m) => ({ title: 'Delete This Match?', message: resultOf(m).words, confirm: 'Delete' }),
    onDelete: (m) => forget(m.id),
    right: { word: 'Put Back', on: (m) => { archiveMatch(m.id, false); AccessibilityInfo.announceForAccessibility('Put back'); } },
    row: (m, { closeFirst, remove, aside }) => (
      <Result match={m} tight={tight} onPress={closeFirst(() => go('match', m.id))} actions={[{ name: 'back', label: 'Put Back' }, { name: 'delete', label: 'Delete' }]} onAction={(what) => (what === 'back' ? aside() : remove())} />
    ),
  });
  return (
    <>
      <Page
        title="Archived"
        onBack={back}
        left={(
          <View style={s.parts}>
            <Tx style={T.say}>{away.length === 1 ? 'This match isn’t in your statistics. To put it back, swipe it right.' : 'These matches aren’t in your statistics. To put one back, swipe it right.'}</Tx>
            {away.length ? <Panel>{rows}</Panel> : null}
          </View>
        )}
      />
      {sheet}
    </>
  );
}

const s = StyleSheet.create({ parts: { gap: 18 } });
