/* A list's rows, each swiped left to delete it (swipeRow.js), asked first. items: what is listed; idOf(item); row(item,
   { closeFirst, remove, aside }) draws one, its own tap wrapped in closeFirst so that a row left open closes instead; question(item)
   what is asked ({ title, message, confirm }), or null to delete at once; onDelete(item); word: what the
   red button says, where it isn't Delete; ruled: a line over the first
   too; starts(item): the first of a part of its own, with no line over it; right: { word, on(item) }, what a swipe to the right does, at once, as
   it can be undone (aside() does it with no swipe). The rows come back in the order of the items. */
import React, { useState } from 'react';
import { useAsk } from './ask';
import { Rule, useReduceMotion } from './kit';
import { SwipeRow } from './swipeRow';

export function useSwipeList({ items, idOf, row, question, onDelete, word, ruled = true, starts, right }) {
  const reduce = useReduceMotion();
  const [open, setOpen] = useState(null); // { id, side }
  const [full, setFull] = useState(null);
  const [gone, setGone] = useState(null); // { id, done }
  const [ask, sheet] = useAsk();
  const back = () => { setFull(null); setOpen(null); };
  const remove = (item) => {
    const go = () => { back(); setGone({ id: idOf(item), done: onDelete }); };
    const asked = question && question(item);
    if (asked) ask({ ...asked, onConfirm: go, onCancel: back }); else go();
  };
  const aside = (item) => { back(); setGone({ id: idOf(item), done: right.on }); };
  const sideOf = (x, id) => (x && x.id === id ? x.side : 0);
  const closeFirst = (fn) => () => (open ? setOpen(null) : fn());
  const rows = items.map((item, i) => {
    const id = idOf(item);
    return (
      <React.Fragment key={id}>
        {(i || ruled) && !(starts && starts(item)) ? <Rule inset /> : null}
        <SwipeRow
          open={sideOf(open, id)}
          full={sideOf(full, id)}
          gone={!!gone && gone.id === id}
          reduce={reduce}
          onSwipe={(how, side) => {
            if (how === 'start') { if (!sideOf(open, id)) setOpen(null); return; }
            if (how === 'full') { if (side > 0) { aside(item); return; } setFull({ id, side }); remove(item); return; }
            setOpen(how === 'open' ? { id, side } : null);
          }}
          onDelete={() => remove(item)}
          word={word}
          right={right ? { word: right.word, on: () => aside(item) } : undefined}
          onGone={() => { gone.done(item); setGone(null); }}
        >
          {row(item, { closeFirst, remove: () => remove(item), aside: () => aside(item) })}
        </SwipeRow>
      </React.Fragment>
    );
  });
  return [rows, sheet];
}
