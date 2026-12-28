/* A player's name edited from the pencil on their page (core/rename.js).

     const [edit, over] = useRename(onDone);   edit(name) asks for it; onDone(to) with the name they now go by; {over} over the screen */
import React from 'react';
import { renameStories } from '../narrator';
import { renamePlayer, wouldRename } from '../umpire';
import { useAsk } from './ask';
import { usePrompt } from './prompt';

const CLEAR = 400; // for iOS to put one box away before the next
export function useRename(onDone) {
  const [prompt, box, tell] = usePrompt();
  const [ask, sheet] = useAsk();
  const change = (name, typed) => {
    const done = renamePlayer(name, typed);
    if (!done) return;
    renameStories(done.ids, name, done.to);
    onDone(done.to);
  };
  const edit = (name) => prompt({
    title: 'Edit Name',
    message: 'Their matches show the new name, too.',
    value: name,
    confirm: 'Save',
    onConfirm: (typed) => {
      const { state, to } = wouldRename(name, typed);
      if (state === 'new') change(name, typed);
      if (state === 'one') setTimeout(() => ask({ title: `Is ${name} the Same Player as ${to}?`, message: `You already have ${/^[AEIOU]/i.test(to) ? 'an' : 'a'} ${to}. Merging puts all their matches under ${to}, and can’t be undone.`, confirm: 'Merge', onConfirm: () => change(name, typed) }), CLEAR);
      if (state === 'two') setTimeout(() => tell({ title: `${name} and ${to} Are Two Players`, message: 'They’ve been in a match together. Add an initial to tell them apart.' }), CLEAR);
    },
  });
  return [edit, <>{box}{sheet}</>];
}
