/* A match's report (core/report.js): its cover is shown while the cover's choices are made, and the whole of it is made when it is
   shared (Francisco, 28 December 2026: "At most it should show the cover only and when clicked on share it should then become the
   full document"). Until then nothing is made: it was made as the page opened and again at every choice, shown page by page in a
   view that took the scrolling for itself, and where Apple's model had written the match's summary it was made again without end
   and could never be shared (summary.js).

   Its cover has the reel's own choices (Francisco, 27 December 2026: "The report should have options for the cover… and offer a QR
   code to see it online on the web"): the colour, which is the reel's and the picture's too, and what it stands on, plain or one of
   the reel's photographs; and, where the match has a link or can have one, that link as a code to scan. The colour is the pages' too, and Coach's
   Notes are at their end unless they are turned off (ui/coach.js). */
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addressOf, linkTo, useAccount } from '../account';
import { ofMatch } from '../core/coach';
import { rowsIn } from '../core/coached';
import { partsOf } from '../core/figures';
import { sideNames, turned, winnerOf } from '../core/match';
import { namedFor } from '../core/naming';
import { placeOf, statsFor } from '../core/players';
import { choices, choose } from '../narrator';
import { previewScreen } from '../preview';
import { codeOf } from '../qr';
import { coverPage, makeReport } from '../report';
import { useSummary } from '../summary';
import { isSample } from '../sample';
import { chooseFrom, useChosen } from '../several';
import { useMatch } from '../shown';
import { useCoach } from '../ui/coach';
import { Leaf, Making, useCovering, useMaking, useSheetOf } from '../ui/covering';
import { Row, Rows, Section, SwitchRow } from '../ui/kit';
import { useNamed } from '../ui/named';
import { Page } from '../ui/page';
import { useKinds } from '../ui/shared';

export default function Report({ go, back, id }) {
  const { match, matches } = useMatch(id);
  return match ? <Of key={id} {...{ go, back, match, matches }} /> : null;
}
function Of({ go, back, match, matches }) {
  /* Whose report it is: yours, or the other side's, with the same match told from theirs. Only where both sides are named, and theirs already
     where it was come to from one of them (Choose.js). */
  const chosen = useChosen();
  const [side, setSide] = useState(() => { const at = chosen.about && chosen.ids.length === 1 && chosen.ids[0] === match.id ? placeOf(match, chosen.about.toLowerCase()) : null; return at ? at.side : 0; });
  const pairs = sideNames(match.setup);
  const sides = match.setup.players.every((pair) => pair.some(Boolean));
  const theirs = useMemo(() => (side ? turned(match) : match), [match, side]);
  const { shown, names, initials, row } = useNamed(theirs);
  // what is written of it names both sides, so theirs is told in the same words, never written again
  const told = useMemo(() => (side ? namedFor(match, names) : shown), [side, match, names, shown]);
  const { paragraphs, writing } = useSummary(told);
  const { signedIn, links, busy, trouble } = useAccount();
  const [view, rows] = useMemo(() => [ofMatch(theirs, statsFor(theirs), winnerOf(theirs)), rowsIn(partsOf(theirs, statsFor(theirs)))], [theirs]);
  const coach = useCoach(view, rows);
  const covering = useCovering();
  const { look, tint, ground, laid } = covering;
  const [coded, setCoded] = useState(() => choices().code !== false); // on the cover wherever the match has a link, until it is turned off

  // the match's link, as a code: only one that is already there, or that was asked for here
  const token = links[match.id];
  const code = useMemo(() => (coded && token ? { ...codeOf(addressOf(token)), address: addressOf(token) } : null), [coded, token]);
  const [asked, setAsked] = useState(false); // for a link, here: what stopped it is then said under it
  const link = async (on) => {
    choose({ code: on });
    setCoded(on);
    setAsked(on);
    if (on && !token && !previewScreen) await linkTo(match.id, names);
  };
  // chosen after the link was made, how they are named changes what it shows
  useEffect(() => { if (code && signedIn && !previewScreen) linkTo(match.id, names); }, [names]);

  const cover = useMemo(() => ({ look, ground, code }), [look, ground, code]);
  // the cover as it is to be: the report's own first page, and nothing else of it
  const page = useMemo(() => coverPage(shown, cover), [shown, cover]);
  /* Made when it is shared, of the match as it is named, what is written of it and the cover as it stands. What is written is waited for where
     Apple's model is still at it, and so is a photograph still being drawn. */
  const making = useMaking(() => makeReport(shown, paragraphs, { ...cover, notes: coach.notes }), !!writing || coach.writing || !laid, [side, names, covering.of, code ? code.address : '', JSON.stringify(paragraphs), coach.of].join('|'));
  const kinds = useKinds('report', go, match.id);
  const sized = useSheetOf(kinds.tall);
  const can = signedIn || !!token;
  return (
    <Page
      onBack={back}
      bar="Share"
      over
      left={(
        <>
        {kinds.above}
        <Leaf html={page} label={`The report’s cover${initials ? ', with initials' : ''}`} sized={sized} tint={tint} failed={making.failed}>{covering.unseen}</Leaf>
        </>
      )}
      foot={<Making {...making} />}
      right={(
        <View style={own.parts}>
          {kinds.first}
          {sides ? (
            <Section title="Report for">
              <Rows>{pairs.map((n, x) => <Row key={x} title={n} ticked={side === x} onPress={() => setSide(x)} />)}</Rows>
            </Section>
          ) : null}
          {coach.choice}
          {covering.choices}
          {row}
          {/* a code is a link, and a sample match has none */}
          {isSample(match.id) ? null : <Section footer={trouble && asked && !token ? trouble : can ? 'Puts a code on the cover that opens this match on the web. Anyone who scans it can see the match and its numbers, without an account.' : 'With an account, the cover can have a code that opens this match on the web.'}>
            <Rows>
              {can
                ? <SwitchRow title="QR Code" value={coded && (!!token || busy === 'link')} disabled={busy === 'link'} onChange={link} />
                : <Row title="QR Code" value="Sign In" opens onPress={() => go('account')} />}
            </Rows>
          </Section>}
          {matches.length > 1 ? <Rows><Row title="Report on Several Matches" opens onPress={() => chooseFrom(go, matches, null, match)} /></Rows> : null}
        </View>
      )}
    />
  );
}

const own = StyleSheet.create({ parts: { gap: 30 } });
