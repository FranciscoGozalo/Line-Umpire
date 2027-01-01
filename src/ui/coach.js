/* Coach's Notes among a report's choices, on from the start (Francisco, 31 December 2026: "Build for both, turn it on") and kept from one report to the
   next, as its cover's choices are. Apple's model writes them (src/coached.js) from the moment the report is opened, and under the switch is how far it
   is; once it has, the sparkles that mark its words wherever the app shows them (sparkles.js), and Umpire's own are there where it couldn't.

     useCoach(view)   { notes: to be printed, or null where they are off or there is too little to go on, writing: { n, of } while they are written, or
                      false, of: what they come to, in so many words, choice: the switch }
       view: coach.js ofMatch's or ofSeveral's */
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNotes } from '../coached';
import { foundIn } from '../core/coach';
import { choices, choose } from '../narrator';
import { Rows, Section, SwitchRow, Tx } from './kit';
import { Marked, Sparkling } from './sparkles';
import { useType } from './theme';

const WHAT = 'What to work on, what’s already working and a plan for the next match, after the figures. Turn it off to leave them out of what you share.';
const ROOM = '\u2003\u2002'; // the sparkles' own, as sparkles.js leaves it

export function useCoach(view) {
  const enough = useMemo(() => !!foundIn(view), [view]);
  const [on, setOn] = useState(() => choices().coach !== false);
  const { notes, writing, failed } = useNotes(on && enough ? view : null);
  const apple = notes && !writing && notes.apple;
  return {
    notes, writing, of: notes ? JSON.stringify(notes) : '',
    choice: (
      <Section under={<Under {...{ enough, writing, apple, failed }} />}>
        <Rows><SwitchRow title="Coach’s Notes" value={on && enough} disabled={!enough} onChange={(v) => { choose({ coach: v }); setOn(v); }} /></Rows>
      </Section>
    ),
  };
}
function Under({ enough, writing, apple, failed }) {
  const T = useType();
  const foot = StyleSheet.flatten(T.foot);
  if (!enough) return <Tx style={T.foot}>There aren’t enough points here yet for Coach’s Notes.</Tx>;
  if (writing) {
    const said = writing.n ? `Apple Intelligence is writing them, ${writing.n} of ${writing.of - 1}.` : 'Apple Intelligence is reading your figures.';
    return <View accessible accessibilityLabel={said}><Tx style={T.foot}>{ROOM}{said}</Tx><Sparkling style={foot} /></View>;
  }
  const mark = apple ? { title: 'Written by Apple Intelligence', message: `${apple === 'server' ? 'On Apple’s servers' : 'On your iPhone'}, from your figures and what coaches generally advise. It can make mistakes.` } : null;
  return <Marked mark={mark} style={foot} accessibilityLabel={mark ? WHAT : undefined}>{failed && !apple ? `${WHAT} Apple Intelligence couldn’t write them this time, so Umpire did.` : WHAT}</Marked>;
}
