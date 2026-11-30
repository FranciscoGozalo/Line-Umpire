/* Match: keeping the score while calling. Set up who is playing, who serves first, who starts at the phone's end and
   the format; then, while calling, the score shows beside the picture, a point goes to a side with a tap (or with an
   "Out" on the other half, or a double fault), and the chair announces the score after every point and every change
   of ends (src/core/match.js). The score also tells the umpire where each serve comes from, so which service box it
   must land in: who starts at the phone's end is asked whether or not points come from calls.

   Three states: no match (the setup, and the last result), a match being played (its score, Carry On, End Match),
   and a match won (its result, New Match). A match ended, or won, is kept among the results. */
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { aheadPhrases, choiceOf, cleanName, formatOf, formatWords, scoreboard, setupOf, setupReady, sideNames, startMatch, stateOf } from '../core/match';
import { ahead } from '../broker';
import { unrecorded } from '../voice';
import { ArrowIcon, MatchIcon } from '../ui/icons';
import { F, FeatureCard } from '../ui/feature';
import { Divider, Field, FieldRow, Group, Row, Segmented, SwitchRow, Tx } from '../ui/kit';
import { Page } from '../ui/layout';
import { themed, useType } from '../ui/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');

// "30 Nov, 14:05" on this iPhone's clock
export function whenWords(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

export default function Match({ go, cal, settings, setSettings, match, setMatch, finishMatch, results, initial }) {
  const T = useType();
  const s = useS();
  const [setup, setSetup] = useState(() => setupOf((initial && initial.matchSetup) || (settings && settings.match)));
  // the setup is remembered for the next match when the page is left, whatever was done on it
  const latest = useRef({ setup, settings, setSettings });
  latest.current = { setup, settings, setSettings };
  useEffect(() => () => {
    const { setup: st, settings: se, setSettings: keep } = latest.current;
    if (!initial) keep({ ...se, match: { ...st, players: st.players.map((p) => p.map(cleanName)) } });
  }, []);

  const state = match ? stateOf(match) : null;
  const names = sideNames(setup);
  const shown = names.map((n, i) => n || `Player ${i + 1}`);
  const ready = setupReady(setup);
  const onward = cal && cal.ok ? 'checks' : 'speaker';
  const change = (patch) => setSetup((old) => ({ ...old, ...patch }));
  const setName = (side, i) => (text) => setSetup((old) => {
    const players = old.players.map((p) => p.slice());
    players[side][i] = text;
    return { ...old, players };
  });
  const choice = choiceOf(setup.format);
  const setChoice = (patch) => change({ format: formatOf({ ...choice, ...patch }) });

  // ending a match being played is asked first: its score is kept, but it can't be carried on
  function askToEnd() {
    if (Platform.OS === 'web') { finishMatch(); return; }
    Alert.alert('End This Match?', 'The score as it stands is kept with the results.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'End Match', style: 'destructive', onPress: () => finishMatch() },
    ]);
  }

  function start() {
    const st = { ...setup, players: setup.players.map((p) => p.map(cleanName)) };
    const m = startMatch(st);
    setMatch(m);
    // the sentences with their names, made in The Tennis Broker voice while you set up
    ahead(unrecorded(aheadPhrases(m.setup)));
    go(onward);
  }

  if (state) {
    const board = scoreboard(state);
    const over = board.over;
    return (
      <Page
        title="Match"
        onBack={() => go('home')}
        lede={over ? 'The match is over, and its result is kept. New Match sets up the next one.' : 'The score is kept while calling. Points are given beside the picture.'}
        actions={{ main: over
          ? { title: 'New Match', icon: MatchIcon, onPress: () => finishMatch() }
          : { title: 'Carry On', icon: ArrowIcon, onPress: () => go(onward) } }}
      >
        <FeatureCard
          style={s.hero}
          accessible
          accessibilityLabel={`${over ? 'Match over' : 'In play'}. ${board.names[0]} against ${board.names[1]}. ${board.line}.${over ? ` ${board.names[board.winner]} won.` : ` ${board.names[board.server]} to serve.`} ${formatWords(match.setup.format)}`}
        >
          <Tx style={F.caps}>{over ? 'Match Over' : 'In Play'}</Tx>
          <Tx style={F.name} numberOfLines={1}>{`${board.names[0]} v ${board.names[1]}`}</Tx>
          <Tx style={F.figure} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{board.line}</Tx>
          <Tx style={[F.line, over && s.won]}>{over ? `${board.names[board.winner]} won.` : `${board.names[board.server]} to serve · ${match.points.length} ${match.points.length === 1 ? 'point' : 'points'} played`}</Tx>
          <View style={s.heroFoot}>
            <View style={F.rule} />
            <Tx style={F.foot}>{formatWords(match.setup.format)}</Tx>
          </View>
        </FeatureCard>
        {over ? null : (
          <Group>
            <Row title="End Match" danger onPress={askToEnd} />
          </Group>
        )}
      </Page>
    );
  }

  const last = results && results[0];
  return (
    <Page
      title="Match"
      onBack={() => go('home')}
      lede="The chair calls the score after every point, through your speaker. Points are given with a tap while calling."
      actions={{ main: { title: 'Start Match', icon: ArrowIcon, onPress: start, disabled: !ready } }}
    >
      <Group
        title="Players"
        footer={setup.kind === 'doubles' ? 'First names: each team is called by both, “Ana & Ben”.' : 'First names, as the chair will say them.'}
      >
        <View style={s.inset}>
          <Segmented label="Players" value={setup.kind} onChange={(v) => change({ kind: v })} options={[['singles', 'Singles'], ['doubles', 'Doubles']]} />
        </View>
        {[0, 1].map((side) => (
          <React.Fragment key={side}>
            <Divider />
            <FieldRow title={setup.kind === 'doubles' ? `Team ${side + 1}` : `Player ${side + 1}`}>
              <Field
                value={setup.players[side][0]}
                onChangeText={setName(side, 0)}
                placeholder="First name"
                accessibilityLabel={setup.kind === 'doubles' ? `Team ${side + 1}, first player's first name` : `Player ${side + 1}'s first name`}
                autoCapitalize="words"
                textContentType="none"
                autoComplete="off"
                returnKeyType="done"
                maxLength={20}
              />
              {setup.kind === 'doubles' ? (
                <>
                  <Tx style={[T.body, s.and]}>&</Tx>
                  <Field
                    value={setup.players[side][1]}
                    onChangeText={setName(side, 1)}
                    placeholder="First name"
                    accessibilityLabel={`Team ${side + 1}, second player's first name`}
                    autoCapitalize="words"
                    textContentType="none"
                    autoComplete="off"
                    returnKeyType="done"
                    maxLength={20}
                  />
                </>
              ) : null}
            </FieldRow>
          </React.Fragment>
        ))}
      </Group>

      <Group title="Serves First">
        <View style={s.inset}>
          <Segmented label="Serves first" value={setup.server} onChange={(v) => change({ server: v })} options={[[0, shown[0]], [1, shown[1]]]} />
        </View>
      </Group>

      <Group title="At the Phone’s End First" footer="With who serves and the score, this tells the phone which service box each serve must land in.">
        <View style={s.inset}>
          <Segmented label="At the phone’s end first" value={setup.near} onChange={(v) => change({ near: v })} options={[[0, shown[0]], [1, shown[1]]]} />
        </View>
      </Group>

      <Group title="Format" footer={formatWords(setup.format)}>
        <View style={s.inset}>
          <Segmented label="Sets" value={choice.sets} onChange={(v) => setChoice({ sets: v })} options={[[3, 'Best of Three'], [1, 'One Set']]} />
        </View>
        <Divider />
        <SwitchRow title="Tie-Break at 6–6" value={choice.tiebreak} onChange={(v) => setChoice({ tiebreak: v })} />
        {choice.sets === 3 ? (
          <>
            <Divider />
            <SwitchRow title="Match Tie-Break" detail="To ten, in place of a final set." value={choice.matchTiebreak} onChange={(v) => setChoice({ matchTiebreak: v })} />
          </>
        ) : null}
        <Divider />
        <SwitchRow title="No-Ad Scoring" detail="One deciding point at deuce." value={choice.noAd} onChange={(v) => setChoice({ noAd: v })} />
      </Group>

      <Group
        title="Points"
        footer={setup.fromOuts
          ? 'An “Out” gives the point to the side at that end: the other side hit it out. A double fault gives it to the receiver. Every other point is a tap.'
          : 'Every point is given with a tap while calling. Serves and rally balls are still called.'}
      >
        <SwitchRow title="Points from Calls" value={setup.fromOuts} onChange={(v) => change({ fromOuts: v })} />
      </Group>

      {last ? (
        <Group title="Last Match">
          <Row title={last.words} detail={whenWords(last.ended || last.started)} />
        </Group>
      ) : null}
    </Page>
  );
}

const useS = themed((C) => StyleSheet.create({
  inset: { padding: 12 },
  and: { color: C.dim },
  hero: { paddingHorizontal: 20, paddingVertical: 18, gap: 3 },
  heroFoot: { gap: 10, marginTop: 12 },
  won: { color: '#FFFFFF', fontWeight: '600' },
}));
