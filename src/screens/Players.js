/* Players, the second of the app's places (ui/tabs.js): the people you play with, A to Z, each with how they have done, opened with a tap
   and removed with a swipe. Add Player is one of the page's buttons, as it is in The Tennis Broker (Francisco, 28 December 2026: "once
   players section is open add player should be a button like it is on the tennis broker app"), and asks for the name as iOS asks for
   an album's. On an open iPhone Duo on its side the list is one half and the player picked the other. */
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { rosterOf } from '../core/players';
import { previewMenu } from '../preview';
import { addPlayer, removePlayer, useUmpire } from '../umpire';
import { Panel } from '../ui/card';
import { AddPersonIcon, GearIcon } from '../ui/icons';
import { Disc, Round, Row, Tx } from '../ui/kit';
import { Page, useShape } from '../ui/page';
import { REMOVE } from '../ui/players';
import { usePrompt } from '../ui/prompt';
import { useRename } from '../ui/rename';
import { useSwipeList } from '../ui/swipeList';
import { useType } from '../ui/theme';
import { EditName, PlayerParts, wonWords } from './Player';

export default function Players({ go, back, tab, root }) {
  const T = useType();
  const { matches, people } = useUmpire();
  const open = useShape().kind === 'open';
  const players = useMemo(() => rosterOf(people, matches), [people, matches]);
  const [picked, pick] = useState(null);
  // on two halves somebody is always shown beside the list: the first, until another is picked
  const player = open ? (players.find((p) => p.name === picked) || players[0] || {}).name : null;
  const [names, asked] = useSwipeList({
    items: players,
    idOf: (p) => p.name,
    question: (p) => REMOVE(p.name, p.played),
    onDelete: (p) => removePlayer(p.name),
    word: 'Remove',
    row: (p, { closeFirst, remove }) => <Row title={p.name} value={wonWords(p)} left={<Disc name={p.name} />} opens={!open} picked={open && p.name === player} onPress={closeFirst(() => (open ? pick(p.name) : go('player', p.name)))} actions={[{ name: 'delete', label: 'Remove' }]} onAction={remove} />,
  });
  const [edit, over] = useRename(pick);
  const [prompt, box] = usePrompt();
  // somebody already here is picked, not added twice (umpire.js)
  const add = () => prompt({ title: 'Add Player', message: 'Enter their name.', value: '', confirm: 'Add', onConfirm: (typed) => { const name = addPlayer(typed); if (name) pick(name); } });
  useEffect(() => { if (previewMenu === 'add') add(); }, []);
  return (
    <>
      <Page
        title="Players"
        onBack={root ? null : back}
        tabs={root ? { at: 'players', pick: tab } : null}
        actions={(
          <>
            <Round icon={AddPersonIcon} label="Add Player" onPress={add} />
            {open && player ? <EditName name={player} onPress={() => edit(player)} /> : null}
            {root ? <Round icon={GearIcon} label="Settings" onPress={() => go('settings')} /> : null}
          </>
        )}
        left={players.length ? <Panel>{names}</Panel> : <Tx style={T.say}>Add the people you play with. Each of them gets a page with their results and numbers.</Tx>}
        right={open ? (player ? <PlayerParts key={player} name={player} go={go} whole /> : <View />) : null}
      />
      {asked}
      {over}
      {box}
    </>
  );
}
