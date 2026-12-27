/* In the place of a page that can't be drawn (App.js): said plainly, with a way on, so that nobody is left with an empty screen
   or a match they can't get past. */
import React from 'react';
import { isOver } from '../core/match';
import { useUmpire } from '../umpire';
import { useEnd } from '../ui/end';
import { Go, Row, Rows, Tx } from '../ui/kit';
import { Page } from '../ui/page';
import { useType } from '../ui/theme';

export default function Problem({ first, again, home }) {
  const T = useType();
  const { match } = useUmpire();
  const live = match && !isOver(match) ? match : null;
  const [end, asking] = useEnd(live);
  return (
    <>
      <Page
        title="Something Went Wrong"
        left={<Tx style={T.say}>This page couldn’t be opened. Your matches are all still here.</Tx>}
        right={first && !live ? null : <Rows>{first ? null : <Row title="Go to the First Page" step onPress={home} />}{live ? <Row title="End Match" danger onPress={end} /> : null}</Rows>}
        foot={<Go title="Try Again" onPress={again} />}
      />
      {asking}
    </>
  );
}
