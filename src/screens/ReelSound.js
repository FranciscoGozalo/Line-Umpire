/* What is heard in a reel, chosen on the reel's own page (Reel.js) with the film still in view: who tells it and how (core/styles.js),
   and its music (core/songs.js). Each opens in the place of the page's own rows, and closes onto them.

     Teller      the narrator: the styles, whether it is read aloud, and its words written afresh
     useSongs()  the music: the app's own track, the styles composed for this match, and the songs kept. → { list, asked (over the page) } */
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { OWN, SONGS, songStyle } from '../core/songs';
import { STYLES } from '../core/styles';
import { composing, composeSong, keepSong, keptSongs, removeSong, songFor } from '../songs';
import { Panel } from '../ui/card';
import { PlayIcon, StopIcon } from '../ui/icons';
import { Row, Rows, Section, SwitchRow, Tx } from '../ui/kit';
import { useSwipeList } from '../ui/swipeList';
import { useColours, useType } from '../ui/theme';

// what came of asking Claude (core/brief.js)
const UNWRITTEN = {
  refused: 'Claude didn’t accept your key. Paste it again in Settings.',
  spent: 'Your Claude account has no credit. Add some on Claude’s website, then tap Write Another.',
  busy: 'Claude is busy. Try again in a moment.',
  failed: 'Something went wrong at Claude. Try again later.',
  offline: 'Claude couldn’t be reached. Try again in a moment.',
  unusable: 'Nothing Claude wrote was right for this match. Try again.',
};
// what stopped a song (elevenlabs.js compose), and what to do about it
export const UNSUNG = {
  offline: 'The song couldn’t be composed: ElevenLabs couldn’t be reached. Try again, or choose other music.',
  busy_there: 'The song couldn’t be composed: ElevenLabs is busy. Try again in a moment.',
  spent: 'The song couldn’t be composed: your ElevenLabs account has no credits left. Choose other music.',
  plan: 'The song couldn’t be composed: ElevenLabs makes music on its paid plans only. Choose other music.',
  closed: 'The song couldn’t be composed: your ElevenLabs key isn’t allowed to make music. Change that on ElevenLabs’ website, or choose other music.',
  refused: 'The song couldn’t be composed: ElevenLabs didn’t accept your key. Paste it again in Settings, or choose other music.',
  none: 'Composing a song needs your ElevenLabs key. Add it in Settings, or choose other music.',
  failed: 'The song couldn’t be composed: something went wrong at ElevenLabs. Try again later, or choose other music.',
  full: 'The song couldn’t be saved. Free some space on this iPhone, then try again.',
};

export function Teller({ style, setStyle, narrator, setNarrator, voiced, words, go }) {
  const T = useType();
  return (
    <View style={s.parts}>
      <Section title="Narrator">
        <Rows>{STYLES.map((x) => <Row key={x.id} title={x.title} detail={x.line} ticked={x.id === style} onPress={() => setStyle(x.id)} label={`${x.title}. ${x.line}`} />)}</Rows>
      </Section>
      <Section footer={voiced ? 'In The Tennis Broker voice, with your ElevenLabs credits. Each line is recorded once.' : 'The Tennis Broker reads the words on screen. It needs an ElevenLabs key.'}>
        <Rows>
          {voiced ? <SwitchRow title="Read Aloud" value={narrator} onChange={setNarrator} /> : <Row title="Read Aloud" value="Set Up in Settings" opens onPress={() => go('settings')} label="Read aloud, set up in Settings" />}
        </Rows>
      </Section>
      <Section title="Words" footer={words.theirs ? 'Written by Claude for this match. It’s sent the score, never a name.' : words.key ? 'Claude writes them for this match once you’ve chosen. It’s sent the score, never a name.' : 'These are Umpire’s own. With a key, Claude writes them for each match.'}>
        <Rows>
          <Row title={words.writing ? 'Writing…' : 'Write Another'} step disabled={words.writing} onPress={words.another} />
          {words.key ? null : <Row title="Written by Claude" value="Set Up in Settings" opens onPress={() => go('settings')} label="Written by Claude, set up in Settings" />}
        </Rows>
        {words.state && UNWRITTEN[words.state] ? <Tx style={[T.foot, s.under]} accessibilityLiveRegion="polite">{UNWRITTEN[words.state]}</Tx> : null}
      </Section>
    </View>
  );
}

// A song to hear, at the end of its row: played, then stopped.
function Hear({ on, onPress, title }) {
  const C = useColours();
  const Picture = on ? StopIcon : PlayIcon;
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={on ? 'Stop' : `Hear ${title}`} style={({ pressed }) => [s.hear, { backgroundColor: C.fill, opacity: pressed ? 0.5 : 1 }]}>
      <Picture size={20} color={C.you} />
    </Pressable>
  );
}

/* music: what the reel is set to; seconds: how long it is; match, label: the match's id, and what a song composed for it is
   called; hearing: the one playing now; hear(which): plays it, or stops it. */
export function useSongs({ music, setMusic, voiced, match, label, seconds, hearing, hear, go }) {
  const T = useType();
  const [, again] = useState(0);
  const [trouble, setTrouble] = useState(null);
  const more = (id, title) => ({
    right: <Hear on={hearing === id} title={title} onPress={() => hear(id)} />,
    actions: [{ name: 'hear', label: hearing === id ? 'Stop' : 'Hear' }],
  });
  const choose = (id) => { setTrouble(null); setMusic(id); };
  const compose = async (id) => {
    setTrouble(null);
    const asked = composeSong(id, seconds, { match, label });
    again((n) => n + 1);
    const { state } = await asked;
    if (state !== 'ready') setTrouble(state);
    again((n) => n + 1);
  };
  const [rows, asked] = useSwipeList({
    ruled: false,
    items: keptSongs(),
    idOf: (x) => x.id,
    question: (x) => ({ title: 'Delete This Song?', message: `${songStyle(x.style).title}, composed for ${x.label}. Reels already made keep it.`, confirm: 'Delete' }),
    onDelete: (x) => { if (hearing === `song:${x.id}`) hear(hearing); if (music === `song:${x.id}`) setMusic(OWN.id); removeSong(x.id); again((n) => n + 1); },
    row: (x, { closeFirst, remove }) => {
      const id = `song:${x.id}`;
      const { title } = songStyle(x.style);
      const own = more(id, title);
      return <Row title={title} detail={x.label} label={`${title}, composed for ${x.label}`} ticked={music === id} onPress={closeFirst(() => choose(id))} right={own.right} actions={[...own.actions, { name: 'delete', label: 'Delete' }]} onAction={(how) => (how === 'delete' ? remove() : hear(id))} />;
    },
  });
  const list = (
    <View style={s.parts}>
      <Section title="Music">
        <Rows>
          <Row title={OWN.title} detail={OWN.line} ticked={music === OWN.id} onPress={() => choose(OWN.id)} {...more(OWN.id, OWN.title)} onAction={() => hear(OWN.id)} label={`${OWN.title}. ${OWN.line}`} />
          <Row title="No Music" ticked={music === 'none'} onPress={() => choose('none')} />
        </Rows>
      </Section>
      {keptSongs().length ? <Section title="Your songs"><Panel>{rows}</Panel></Section> : null}
      <Section title="Composed for this match" footer={voiced ? 'ElevenLabs composes the one you choose, with your credits, in a minute or two. Keep it to use it in other reels.' : 'ElevenLabs composes the one you choose. It needs your ElevenLabs key.'}>
        <Rows>
          {voiced ? null : <Row title="ElevenLabs" value="Set Up in Settings" opens onPress={() => go('settings')} label="ElevenLabs key, set up in Settings" />}
          {SONGS.map((x) => {
            const on = music === x.id;
            const song = songFor(match, x.id);
            const busy = composing(match, x.id);
            const heard = song && !busy ? more(x.id, x.title) : {};
            return (
              <View key={x.id}>
                <Row title={x.title} detail={x.line} ticked={on} disabled={!voiced} onPress={() => choose(x.id)} {...heard} onAction={() => hear(x.id)} label={`${x.title}. ${x.line}`} />
                {on && voiced ? <Row title={busy ? 'Composing…' : song ? 'Compose Another' : 'Compose It Now'} step disabled={busy} onPress={() => compose(x.id)} /> : null}
                {on && song && !busy ? <SwitchRow title="Keep for Other Reels" value={song.kept} onChange={(v) => { keepSong(song.id, v); again((n) => n + 1); }} /> : null}
              </View>
            );
          })}
        </Rows>
        {trouble ? <Tx style={[T.foot, s.under]} accessibilityLiveRegion="polite">{UNSUNG[trouble] || UNSUNG.failed}</Tx> : null}
      </Section>
    </View>
  );
  return { list, asked };
}

const s = StyleSheet.create({
  parts: { gap: 30 },
  under: { marginTop: 10, marginHorizontal: 18 },
  hear: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
