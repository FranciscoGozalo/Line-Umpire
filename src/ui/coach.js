/* Coach's Notes among a report's choices (core/coach.js), on from the start (Francisco, 31 December 2026: "Build for both, turn it on") and kept from one
   report to the next, as its cover's choices are.

     useCoach(view, rows)   { notes: to be printed, or null where they are off or there is too little to go on, writing: while Apple's larger model puts
                            them (src/coached.js), of: what they come to, in so many words, choice: the switch }
       view: coach.js ofMatch's or ofSeveral's, rows: every figure behind it, for the model alone */
import React, { useMemo, useState } from 'react';
import { useNotes } from '../coached';
import { coachOf } from '../core/coach';
import { choices, choose } from '../narrator';
import { Rows, Section, SwitchRow } from './kit';

export function useCoach(view, rows) {
  const own = useMemo(() => coachOf(view), [view]);
  const [on, setOn] = useState(() => choices().coach !== false);
  const { notes, writing } = useNotes(on ? own : null, rows);
  const footer = own ? 'What to work on, what’s already working and a plan for the next match, after the figures. Turn it off to leave them out of what you share.' : 'There aren’t enough points here yet for Coach’s Notes.';
  return {
    notes, writing, of: notes ? JSON.stringify(notes) : '',
    choice: (
      <Section footer={footer}>
        <Rows><SwitchRow title="Coach’s Notes" value={on && !!own} disabled={!own} onChange={(v) => { choose({ coach: v }); setOn(v); }} /></Rows>
      </Section>
    ),
  };
}
