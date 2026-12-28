/* Who's Playing?, the first step of New Match (Francisco, 25 December 2026: "it should ask for players when setting a match and
   store them as players (like the tennis broker)"). Its seats are at the top, the one being filled underlined; under them, or
   beside them where there is room, every player kept here, A to Z. A tap puts one in the seat and goes on to the next that
   is empty; a tap on one already in takes them out. A name typed is a new player, kept for the next match too.

   Signed in with the account of The Tennis Broker (src/broker.js), the list can be any of its groups' instead: whoever is
   picked from one is kept here too, under their first name (core/groups.js). */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { refresh, show, signIn, TROUBLE, useBroker } from '../broker';
import { inOrder, keptAs } from '../core/groups';
import { playNames } from '../core/match';
import { rosterOf } from '../core/players';
import { emptySeat, nobody, seat, seatOf, seatsOf, seatWords } from '../core/setup';
import { addFrom, addPlayer, removePlayer, setUp, useUmpire } from '../umpire';
import { Card, Panel } from '../ui/card';
import { Choice, Disc, Go, Row, Rows, Rule, Section, Tx } from '../ui/kit';
import { MenuCapsule } from '../ui/menu';
import { Body, useShape, Wide } from '../ui/page';
import { AddPlayer, narrowed, REMOVE } from '../ui/players';
import { sizeFor } from '../ui/shape';
import { useSwipeList } from '../ui/swipeList';
import { themed, useColours, useType } from '../ui/theme';

// The seats of the match, theirs over yours: a tap chooses the one to fill.
export function Seats({ all, at, setup, onPick, w }) {
  const T = useType();
  const C = useColours();
  const s = useS();
  const line = (side, w) => (
    <View style={s.line}>
      {all.filter((x) => x.side === side).map(({ i }, _, both) => {
        const name = setup.players[side][i];
        const said = playNames(setup)[side][i];
        const on = at.side === side && at.i === i;
        const colour = side ? C.ink : C.you;
        const words = seatWords(setup, side, i);
        const size = sizeFor(said || 'Choose', (w - (both.length - 1) * 16) / both.length, 28, 15, 0.62);
        return (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={name ? `${words}, ${name}` : `${words}, nobody yet`} accessibilityState={{ selected: on }} onPress={() => onPick({ side, i, own: true })} style={({ pressed }) => [s.seat, { opacity: pressed ? 0.5 : 1 }]}>
            <Tx maxFontSizeMultiplier={1.2} style={T.foot}>{words}</Tx>
            <Tx maxFontSizeMultiplier={1} numberOfLines={1} style={[s.name, { fontSize: size, color: name ? colour : C.faint }]}>{said || 'Choose'}</Tx>
            <View style={[s.bar, on && { backgroundColor: colour }]} />
          </Pressable>
        );
      })}
    </View>
  );
  return <>{line(1, w)}<View style={s.gap}><Rule /></View>{line(0, w)}</>;
}

// tapped: the seat to fill first, side then place ("10"), or null for the first that is empty; on: to the next step
export default function Who({ tapped, back, on }) {
  const s = useS();
  const low = useShape().kind === 'low';
  const { setup, people, links, matches } = useUmpire();
  const { signedIn, groups, source, busy, trouble } = useBroker();
  useEffect(() => { refresh(true); }, []);
  const [typed, setTyped] = useState('');
  const chosen = () => (tapped ? { side: Number(tapped[0]), i: Number(tapped[1]), own: true } : null); // own: chosen by hand
  const [picked, setPicked] = useState(chosen);
  useEffect(() => { if (tapped) setPicked(chosen()); }, [tapped]);
  const all = seatsOf(setup);
  const at = (picked && all.find((x) => x.side === picked.side && x.i === picked.i)) || emptySeat(setup) || all[0];

  const tap = (name) => { const next = seat(setup, name, at); setUp({ ...setup, ...next.setup }); setPicked(next.at); };
  // with every seat taken and none chosen, a new player only joins the list
  const add = (name) => { const kept = addPlayer(name); if (kept && !seatOf(setup, kept) && (emptySeat(setup) || (picked && picked.own))) tap(kept); };
  const kind = (k) => { const next = { ...setup, kind: k }; setUp(next); setPicked(emptySeat(next)); };

  const roster = rosterOf(people, matches);
  const [rows, sheet] = useSwipeList({
    items: narrowed(roster, typed, (p) => p.name),
    idOf: (p) => p.name,
    question: (p) => REMOVE(p.name, p.played),
    onDelete: (p) => removePlayer(p.name),
    word: 'Remove',
    row: ({ name }, { closeFirst, remove }) => {
      const in_ = seatOf(setup, name);
      return <Row title={name} left={<Disc name={name} side={in_ ? in_.side : null} />} value={in_ ? seatWords(setup, in_.side, in_.i) : null} ticked={!!in_} onPress={closeFirst(() => { tap(name); setTyped(''); })} actions={[{ name: 'delete', label: 'Remove' }]} onAction={remove} />;
    },
  });
  /* A group's own list: whoever is tapped is kept here as they take their seat. */
  const group = groups.find((g) => g.ref === source);
  const theirs = group ? narrowed(inOrder(group), typed, (p) => p.name).map((p) => {
    const name = keptAs(p.name, { people, links, group });
    const in_ = seatOf(setup, name);
    return <Row key={p.id} title={p.name} detail={p.id === group.me ? 'You' : null} left={<Disc name={p.name} side={in_ ? in_.side : null} />} value={in_ ? seatWords(setup, in_.side, in_.i) : null} ticked={!!in_} onPress={() => { tap(in_ ? name : addFrom(group, p)); setTyped(''); }} />;
  }) : null;
  const from = [{ id: '', name: 'My Players', section: 0, on: !group }, ...groups.map((g) => ({ id: g.ref, name: g.name, section: 1, on: g === group }))];
  const choose = groups.length ? <MenuCapsule name="group" title={group ? group.name : 'My Players'} items={from} onPick={(ref) => { show(ref || null); setTyped(''); }} label={`Players from ${group ? group.name : 'My Players'}`} arrows /> : null;
  return (
    <>
      <Body
        title={low ? null : 'Who’s Playing?'}
        onBack={back}
        near
        over
        footRight
        left={(
          <View style={s.seats}>
            <Choice label="Singles or doubles" value={setup.kind} onChange={kind} options={[['singles', 'Singles'], ['doubles', 'Doubles']]} style={s.kind} />
            <Card style={s.card}><Wide>{(w) => <Seats {...{ all, at, setup, w }} onPick={setPicked} />}</Wide></Card>
          </View>
        )}
        right={(
          <View style={s.parts}>
            {choose}
            <Section title={choose ? null : 'Players'} footer={group ? (group.players.length ? null : 'Nobody is in this group yet.') : roster.length ? null : 'Players you add are saved here for your next match.'}>
              <Panel>
                <AddPlayer typed={typed} setTyped={setTyped} onAdd={add} words={group ? 'Find or Add a Player' : 'Add Player'} />
                {theirs ? theirs.map((row) => <React.Fragment key={row.key}><Rule inset />{row}</React.Fragment>) : rows}
              </Panel>
            </Section>
            {signedIn || typed ? null : (
              <Section footer={TROUBLE[trouble] || 'Pick players from the groups you run or play in.'}>
                <Rows><Row title={busy ? 'Signing In…' : 'Sign In to The Tennis Broker'} step disabled={!!busy} onPress={signIn} /></Rows>
              </Section>
            )}
          </View>
        )}
        // a match can be played without names
        foot={<Go title={nobody(setup) ? 'Continue Without Names' : 'Continue'} onPress={on} />}
      />
      {sheet}
    </>
  );
}

const useS = themed(() => StyleSheet.create({
  parts: { gap: 16 },
  seats: { gap: 12 },
  kind: { height: 44 },
  card: { paddingTop: 10, paddingBottom: 18 },
  gap: { marginTop: 16, marginBottom: 6 },
  line: { flexDirection: 'row', gap: 16 },
  seat: { flex: 1, paddingTop: 10 },
  name: { lineHeight: 36, fontWeight: '600', letterSpacing: -0.7, paddingRight: 2 },
  bar: { height: 3, borderRadius: 2, marginTop: 5 },
}));
