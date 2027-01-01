/* The best there has been of each thing, over the matches kept: each record the way to the match it was set in (core/history.js). */
import React, { useMemo } from 'react';
import { ofKind, recordsOf } from '../core/history';
import { useSeason } from '../seasons';
import { Row, Rows, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useType } from '../ui/theme';
import { dayOf } from '../when';

const OF = { singles: 'In singles', doubles: 'In doubles' };

// id: which matches they are of, 'all', 'singles' or 'doubles'
export default function Records({ go, back, id }) {
  const T = useType();
  const { matches, at } = useSeason();
  const all = useMemo(() => recordsOf(ofKind(matches, id)), [matches, id]);
  const half = Math.ceil(all.length / 2);
  const list = (rows) => <Rows>{rows.map((r) => <Row key={r.id} title={r.title} detail={`${r.by}, ${dayOf(r.match)}`} value={r.value} opens onPress={() => go('match', r.match)} label={`${r.title}: ${r.value}. ${r.by}, ${dayOf(r.match)}`} />)}</Rows>;
  return (
    <Page
      title="Records"
      bar={[OF[id], at && at.name].filter(Boolean).join(' · ') || undefined}
      onBack={back}
      near
      left={all.length ? list(all.slice(0, half)) : <Tx style={T.say}>Records come as you play.</Tx>}
      right={all.length > 1 ? list(all.slice(half)) : null}
    />
  );
}
