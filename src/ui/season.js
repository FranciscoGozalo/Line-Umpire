/* The season a page is of, over it: a tap gives the others, every match together, and the page they are all kept on (src/seasons.js). Nothing is
   there until a season has been started. */
import React from 'react';
import { View } from 'react-native';
import { ALL } from '../core/seasons';
import { lookAt, useSeason } from '../seasons';
import { MenuCapsule } from './menu';

const KEPT = 'seasons';
export function SeasonChoice({ go }) {
  const { seasons, at } = useSeason();
  if (!seasons.length) return null;
  const title = at ? at.name : 'All Matches';
  const items = [
    ...seasons.map((s) => ({ id: s.id, name: s.name, section: 0, on: s === at })),
    { id: ALL, name: 'All Matches', section: 1, on: !at },
    { id: KEPT, name: 'Seasons…', section: 2, on: false },
  ];
  return <View style={{ alignItems: 'flex-start' }}><MenuCapsule name="season" title={title} items={items} onPick={(id) => (id === KEPT ? go('seasons') : lookAt(id))} label={`Season: ${title}`} arrows style={{ width: Math.min(300, Math.max(150, 62 + title.length * 9.4)) }} /></View>;
}
