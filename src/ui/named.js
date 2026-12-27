/* Whether what is shared has names or initials: one choice, the last made, wherever something is shared. */
import React, { useMemo, useState } from 'react';
import { withInitials } from '../core/initials';
import { choices, choose } from '../narrator';
import { Rows, Section, SwitchRow } from './kit';

/* { shown: the match as it is to be shared, initials, row: the switch for it }. A match with nobody named has nothing to choose. */
export function useNamed(match) {
  const [initials, set] = useState(() => !!choices().initials);
  const any = !!match && match.setup.players.flat().some(Boolean);
  const on = any && initials;
  const shown = useMemo(() => (on ? withInitials(match) : match), [match, on]);
  return { shown, initials: on, row: any ? <Section><Rows><SwitchRow title="Initials Only" value={on} onChange={(v) => { set(v); choose({ initials: v }); }} /></Rows></Section> : null };
}
