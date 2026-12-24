/* Past matches, the latest first: each in a sentence, opened with a tap, deleted with a swipe. */
import React, { useMemo } from 'react';
import { resultOf } from '../core/match';
import { long, statsOf } from '../core/stats';
import { forget, useUmpire } from '../umpire';
import { Disclosure } from '../ui/icons';
import { Group, Row, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { useSwipeList } from '../ui/swipeList';
import { useType } from '../ui/theme';
import { whenWords } from '../when';

export default function Matches({ go }) {
  const T = useType();
  const { matches } = useUmpire();
  const items = useMemo(() => matches.map((m) => ({ id: m.id, words: resultOf(m).words, minutes: statsOf(m).minutes })), [matches]);
  const [rows, sheet] = useSwipeList({
    items,
    idOf: (m) => m.id,
    question: (m) => ({ title: 'Delete This Match?', message: m.words, confirm: 'Delete' }),
    onDelete: (m) => forget(m.id),
    row: (m, { closeFirst, remove }) => (
      <Row
        title={m.words}
        detail={`${whenWords(m.id)} · ${long(m.minutes)}`}
        label={`${m.words}. ${whenWords(m.id)}`}
        chevron={<Disclosure />}
        onPress={closeFirst(() => go('match', m.id))}
        actions={[{ name: 'delete', label: 'Delete' }]}
        onAction={remove}
      />
    ),
  });
  return (
    <>
      <Page title="Matches" onBack={() => go('home')}>
        {items.length ? <Group footer="Kept on this iPhone. Swipe one left to delete it.">{rows}</Group>
          : <Tx style={T.sub}>Matches you finish on Apple Watch are kept here, each with its numbers and its reel.</Tx>}
      </Page>
      {sheet}
    </>
  );
}
