/* What a match is shared as: a reel, a picture or a report, side by side on each one's page, as The Tennis Broker has Picture and Reel
   across the top of its own (Francisco, 27 December 2026: "Share should mean real, sticker, report (see how tennis broker handles it)").
   Choosing another puts its page where this one was, with nothing moving but what is under it, and the one chosen last is where Share opens
   next. A sticker is the first of a picture's shapes (core/picture.js).

     useKinds(value, go, id, show)  { above, first }: the three, where this page has them: over what is shown, where a page is one column;
                                    first among its choices, where it is two parts, so what is shown keeps all of its room */
import React from 'react';
import { View } from 'react-native';
import { choices, choose } from '../narrator';
import { Choice } from './kit';
import { useShape } from './page';

export const KINDS = [['reel', 'Reel'], ['picture', 'Picture'], ['report', 'Report']];
export const KINDS_TALL = 70; // their height over what is shown, with the gap under them
export const kindChosen = () => { const { kind } = choices(); return KINDS.some(([k]) => k === kind) ? kind : 'reel'; };

function Kinds({ value, go, id }) {
  return <Choice label="What to share" value={value} options={KINDS} onChange={(k) => { if (k === value) return; choose({ kind: k }); go(k, id, true, true); }} />;
}

export function useKinds(value, go, id, show = true) {
  const { side, kind } = useShape();
  const split = side || kind === 'tall';
  if (!show) return { above: null, first: null, tall: 0 };
  const control = <Kinds {...{ value, go, id }} />;
  return split ? { above: null, first: control, tall: 0 } : { above: <View style={{ height: KINDS_TALL }}>{control}</View>, first: null, tall: KINDS_TALL };
}
