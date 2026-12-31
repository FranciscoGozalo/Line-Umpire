/* How whoever played is named on what is shared: by the first name and the surname's initial ("Morag D."), in full, or by initials. One
   choice, the last made, wherever something is shared (Francisco, 27 December 2026: "The full name record should appear just on the app.
   Reels, etc, should use first name + initial"). */
import React, { useMemo, useState } from 'react';
import { NAME_STYLES, namedFor, nameStyle } from '../core/naming';
import { choices, choose } from '../narrator';
import { Row, Rows, Section } from './kit';

// What was chosen last: before there were three ways there was a switch, Initials Only
export const namesChosen = () => { const c = choices(); return nameStyle(c.names || (c.initials ? 'initials' : 'initial')); };

/* The three ways as rows to tick. */
export function Names({ value, onChange, footer }) {
  return (
    <Section title="Names" footer={footer}>
      <Rows>
        {NAME_STYLES.map((x) => <Row key={x.id} title={x.title} ticked={value === x.id} onPress={() => onChange(x.id)} />)}
      </Rows>
    </Section>
  );
}

/* { shown: the match as it is to be shared, names: which way, initials: whether it is by initials, row: the choice of it }. A match with nobody
   named has nothing to choose. */
export function useNamed(match, footer) {
  const any = !!match && match.setup.players.flat().some(Boolean);
  const { names, row } = useNames(any, footer);
  const shown = useMemo(() => (any ? namedFor(match, names) : match), [match, any, names]);
  return { shown, names, initials: any && names === 'initials', row };
}
// The choice alone, for what is of more than one match. any: whether anybody is named in it.
export function useNames(any, footer) {
  const [names, set] = useState(namesChosen);
  return { names, row: any ? <Names value={names} footer={footer} onChange={(v) => { set(v); choose({ names: v, initials: v === 'initials' }); }} /> : null };
}
