/* A list's rows, each swiped left to delete it (swipeRow.js), asked first. items: what is listed; idOf(item); row(item,
   { closeFirst, remove }) draws one, its own tap wrapped in closeFirst so that a row left open closes instead; question(item)
   what is asked ({ title, message, confirm }), or null to delete at once; onDelete(item); word: what the
   red button says, where it isn't Delete; ruled: a line over the first
   too; starts(item): the first of a part of its own, with no line over it. The rows come back in the order of the items. */
import React, { useState } from 'react';
import { useAsk } from './ask';
import { Rule, useReduceMotion } from './kit';
import { SwipeRow } from './swipeRow';

export function useSwipeList({ items, idOf, row, question, onDelete, word, ruled = true, starts }) {
  const reduce = useReduceMotion();
  const [open, setOpen] = useState(null);
  const [full, setFull] = useState(null);
  const [gone, setGone] = useState(null);
  const [ask, sheet] = useAsk();
  const back = () => { setFull(null); setOpen(null); };
  const remove = (item) => {
    const go = () => { back(); setGone(idOf(item)); };
    const asked = question && question(item);
    if (asked) ask({ ...asked, onConfirm: go, onCancel: back }); else go();
  };
  const closeFirst = (fn) => () => (open ? setOpen(null) : fn());
  const rows = items.map((item, i) => {
    const id = idOf(item);
    return (
      <React.Fragment key={id}>
        {(i || ruled) && !(starts && starts(item)) ? <Rule inset /> : null}
        <SwipeRow
          open={open === id}
          full={full === id}
          gone={gone === id}
          reduce={reduce}
          onSwipe={(how) => {
            if (how === 'start') { if (open !== id) setOpen(null); return; }
            if (how === 'delete') { setFull(id); remove(item); return; }
            setOpen(how === 'open' ? id : null);
          }}
          onDelete={() => remove(item)}
          word={word}
          onGone={() => { onDelete(item); setGone(null); }}
        >
          {row(item, { closeFirst, remove: () => remove(item) })}
        </SwipeRow>
      </React.Fragment>
    );
  });
  return [rows, sheet];
}
