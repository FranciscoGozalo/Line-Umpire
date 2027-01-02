/* What a reel says and what is heard in it, chosen on the reel's own page (Reel.js) with the film still in view: its story, how it is
   told (core/styles.js), and its music (core/songs.js). Each opens in the place of the page's own rows, and closes onto them.

     Story       the whole telling, to be read before any of it is recorded, and who wrote it: Umpire, Apple's model, or any AI elsewhere
     Teller      the narrator: the styles, and whether it is read aloud
     useSongs()  the music: the app's own track, the styles composed for this match, and the songs kept. → { list, asked (over the page) } */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GENRES, OWN, SONGS, genreOf, songStyle } from '../core/songs';
import { NAMES, saidOf } from '../core/stream';
import { STYLES } from '../core/styles';
import { copy, pasted } from '../paste';
import { composing, composeSong, keepSong, keptSongs, removeSong, songFor } from '../songs';
import { Panel } from '../ui/card';
import { Hear } from '../ui/hear';
import { TickIcon, Turning } from '../ui/icons';
import { Row, Rows, Rule, Section, SwitchRow, Tx } from '../ui/kit';
import { Marked } from '../ui/sparkles';
import { useSwipeList } from '../ui/swipeList';
import { useColours, useType } from '../ui/theme';
import { tick } from '../ui/touch';
import { Unfold } from '../ui/unfold';

// what came of asking Apple's model for a story (core/brief.js), and what to do about it
const OTHERWISE = 'or choose Umpire’s Own under Story.';
const UNWRITTEN = {
  limit: `The story couldn’t be written: today’s use of Apple Intelligence is up. Try again tomorrow, ${OTHERWISE}`,
  offline: `The story couldn’t be written: Apple Intelligence couldn’t be reached. Try again, ${OTHERWISE}`,
  busy: `The story couldn’t be written: Apple Intelligence is busy. Try again in a moment, ${OTHERWISE}`,
  refused: `Apple Intelligence wouldn’t write this one. Try again, ${OTHERWISE}`,
  failed: `The story couldn’t be written: something went wrong at Apple Intelligence. Try again later, ${OTHERWISE}`,
  unusable: `The story Apple Intelligence wrote wasn’t true to this match. Try again, ${OTHERWISE}`,
};
// What to say of a story that couldn't be had: { state }
export const unwritten = ({ state }) => UNWRITTEN[state] || UNWRITTEN.failed;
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

/* How far a story is, a line for each thing that has happened (core/stream.js), the newest first so that it is always in sight: the one
   still going on, with how long it has been, then those that are done. */
export function Log({ steps }) {
  const T = useType();
  const C = useColours();
  const [now, setNow] = useState(Date.now);
  const [since, setSince] = useState(Date.now);
  const last = steps[steps.length - 1];
  useEffect(() => { setSince(Date.now()); setNow(Date.now()); }, [last.at]);
  useEffect(() => { const each = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(each); }, []);
  const long = Math.max(0, Math.round((now - since) / 1000));
  return (
    <View style={s.log} accessible accessibilityLabel={saidOf(last, false)} accessibilityLiveRegion="polite">
      <View style={s.step}>
        <View style={s.mark}><View style={[s.dot, { backgroundColor: C.you }]} /></View>
        <Tx style={[T.say, s.said, { color: C.ink }]}>{`${saidOf(last, false)}…`}</Tx>
        <Tx style={[T.say, T.num]}>{`${Math.floor(long / 60)}:${String(long % 60).padStart(2, '0')}`}</Tx>
      </View>
      {steps.slice(0, -1).reverse().map((step, i) => (
        <View key={i} style={s.step}><View style={s.mark}><TickIcon size={16} color={C.you} /></View><Tx style={[T.say, s.said]}>{saidOf(step, true)}</Tx></View>
      ))}
    </View>
  );
}

/* The same from any AI's own app: what it is to be asked is copied, and its answer pasted back. */
const PASTED = {
  unread: 'There’s no story in what was copied. Copy the AI’s whole answer, then paste it again.',
  unusable: 'That story isn’t true to this match, or doesn’t fit these pages. Copy What to Fix, give it to your AI, then paste its new answer.',
};
function Elsewhere({ story }) {
  const T = useType();
  const [copied, setCopied] = useState(null); // which prompt was: the story's `at`, and whether it was what to fix
  const [note, setNote] = useState('');
  const { at, toFix } = story;
  const now = `${at} ${toFix}`;
  useEffect(() => { setNote(''); }, [at]);
  const take = async () => {
    const got = story.paste(await pasted());
    if (got.state === 'ready') setCopied(null);
    setNote(got.state !== 'ready' ? PASTED[got.state] : got.left ? `${got.left === 1 ? '1 line wasn’t' : `${got.left} lines weren’t`} true to this match, so ${got.left === 1 ? 'its page shows' : 'their pages show'} only the figures.` : '');
  };
  return (
    <Section title="Your own AI" footer="Paste the prompt into ChatGPT, Claude or another AI, then copy its whole answer and paste it here. The prompt has the score, never a name.">
      <Rows>
        <Row title={toFix ? 'Copy What to Fix' : 'Copy the Prompt'} step value={copied === now ? 'Copied' : null} onPress={() => { if (copy(story.prompt())) { setCopied(now); setNote(''); } else setNote('Couldn’t copy the prompt. Try again.'); }} />
        <Row title="Paste the Answer" step onPress={take} />
        {story.pasted ? <Row title="Remove This Story" danger onPress={() => { story.drop(); setNote(''); }} /> : null}
      </Rows>
      {note ? <Tx style={[T.foot, s.under]} accessibilityLiveRegion="polite">{note}</Tx> : null}
    </Section>
  );
}

/* story: narrator.js useStory's. Read as it will be heard, one line running into the next. */
export function Story({ story, setWriter }) {
  const T = useType();
  const { theirs, due, writer, writers, writing, state, title, lines } = story;
  const who = NAMES[theirs || writer];
  // an AI's words have its sparkles before them, which say whose they are (ui/sparkles.js)
  const mark = writing || !(story.pasted || theirs) ? null : { title: `Written by ${story.pasted ? 'Your Own AI' : who}`, message: 'From this match’s own figures. It can make mistakes.' };
  const by = story.pasted ? 'If you change the pages in this reel, it needs a new story.' : theirs ? `If you change the pages in this reel, ${who} writes a new story.`
    : due ? `Umpire wrote this story. ${who} writes a new one when you make the reel, or when you tap Write It Now. ${who} is sent the score, never a name.` : 'Umpire wrote this story.';
  return (
    <View style={s.parts}>
      <Section title={title} footer={writing ? null : by}>
        <Panel style={s.telling}><Marked mark={mark} style={[T.body, s.told, writing && s.waiting]}>{lines.map((l) => l.words).join(' ')}</Marked></Panel>
        {writing ? <View style={s.under}><Log {...writing} /></View> : null}
        {state && !writing ? <Tx style={[T.foot, s.under]} accessibilityLiveRegion="polite">{unwritten(state)}</Tx> : null}
      </Section>
      <Section>
        <Rows>
          {story.pasted && writer === 'own' ? null : <Row title={writing ? 'Writing…' : due ? 'Write It Now' : 'Write Another'} step disabled={!!writing} onPress={story.another} />}
        </Rows>
      </Section>
      {writers.length > 1 ? (
        <Section title="Written by">
          <Rows>{writers.map((w) => <Row key={w.id} title={w.title} detail={w.detail} ticked={w.id === writer} disabled={!w.set || !!writing} onPress={() => setWriter(w.id)} label={`${w.title}. ${w.detail}`} />)}</Rows>
        </Section>
      ) : null}
      {writing ? null : <Elsewhere story={story} />}
    </View>
  );
}

export function Teller({ style, setStyle, narrator, setNarrator, voiced, go }) {
  return (
    <View style={s.parts}>
      <Section title="Narrator">
        <Rows>{STYLES.map((x) => <Row key={x.id} title={x.title} detail={x.line} ticked={x.id === style} onPress={() => setStyle(x.id)} label={`${x.title}. ${x.line}`} />)}</Rows>
      </Section>
      <Section footer={voiced ? 'Read in The Tennis Broker voice. Each line is recorded once, using your ElevenLabs credits.' : 'The Tennis Broker voice reads the words on screen. This needs your ElevenLabs key.'}>
        <Rows>
          {voiced ? <SwitchRow title="Read Aloud" value={narrator} onChange={setNarrator} /> : <Row title="Read Aloud" value="Set Up in Settings" opens onPress={() => go('connect', 'elevenlabs')} label="Read aloud, set up in Settings" />}
        </Rows>
      </Section>
    </View>
  );
}

/* music: what the reel is set to; seconds: how long it is; match, label: the match's id, and what a song composed for it is
   called; score(plays): what the reel as it stands asks of its music (core/soundtrack.js), as a genre plays it; hearing: the one playing now, { id, ms };
   hear(which): plays it, or stops it. */
export function useSongs({ music, setMusic, voiced, match, label, seconds, score = () => null, hearing, hear, go }) {
  const T = useType();
  const [, again] = useState(0);
  const [trouble, setTrouble] = useState(null);
  const [open, setOpen] = useState(() => (genreOf(music) || {}).id || null); // the genre whose styles are shown: the one the reel is set to, to begin with
  const playing = (id) => (hearing && hearing.id === id ? hearing : null);
  const more = (id, title) => ({
    right: <Hear of={playing(id)} title={title} onPress={() => hear(id)} />,
    actions: [{ name: 'hear', label: playing(id) ? 'Stop' : 'Hear' }],
  });
  const choose = (id) => { setTrouble(null); setMusic(id); };
  const compose = async (id) => {
    setTrouble(null);
    const asked = composeSong(id, seconds, { match, label }, score(genreOf(id).plays));
    again((n) => n + 1);
    const { state } = await asked;
    if (state !== 'ready') setTrouble(state);
    again((n) => n + 1);
  };
  // one being composed since before the page was opened: what is on it changes once that is done
  useEffect(() => {
    let open = true;
    SONGS.filter((x) => composing(match, x.id)).forEach((x) => composeSong(x.id, seconds, { match, label }).then(({ state }) => { if (!open) return; if (state !== 'ready') setTrouble(state); again((n) => n + 1); }));
    return () => { open = false; };
  }, [match]);
  const [rows, asked] = useSwipeList({
    ruled: false,
    items: keptSongs(),
    idOf: (x) => x.id,
    question: (x) => ({ title: 'Delete This Song?', message: `${songStyle(x.style).title}, composed for ${x.label}. Reels already made keep it.`, confirm: 'Delete' }),
    onDelete: (x) => { if (playing(`song:${x.id}`)) hear(hearing.id); if (music === `song:${x.id}`) setMusic(OWN.id); removeSong(x.id); again((n) => n + 1); },
    row: (x, { closeFirst, remove }) => {
      const id = `song:${x.id}`;
      const { title } = songStyle(x.style);
      const own = more(id, title);
      return <Row title={title} detail={x.label} label={`${title}, composed for ${x.label}`} ticked={music === id} onPress={closeFirst(() => choose(id))} right={own.right} actions={[...own.actions, { name: 'delete', label: 'Delete' }]} onAction={(how) => (how === 'delete' ? remove() : hear(id))} />;
    },
  });
  // a style: its name and how it plays; chosen, what there is to do with it opens under it
  const one = (x) => {
    const on = music === x.id;
    const song = songFor(match, x.id);
    const busy = composing(match, x.id);
    const heard = song && !busy ? more(x.id, x.title) : {};
    return (
      <View key={x.id} style={s.one}>
        <Rule inset />
        <Row title={x.title} detail={x.line} ticked={on} disabled={!voiced} onPress={() => choose(x.id)} {...heard} onAction={() => hear(x.id)} label={`${x.title}. ${x.line}`} />
        <Unfold open={on && !!voiced}>
          <Row title={busy ? 'Composing…' : song ? 'Compose Another' : 'Compose It Now'} step disabled={busy} onPress={() => compose(x.id)} />
          {song && !busy ? <SwitchRow title="Keep for Other Reels" value={song.kept} onChange={(v) => { keepSong(song.id, v); again((n) => n + 1); }} /> : null}
        </Unfold>
      </View>
    );
  };
  const list = (
    <View style={s.parts}>
      <Section title="Music">
        <Rows>
          <Row title={OWN.title} detail={OWN.line} ticked={music === OWN.id} onPress={() => choose(OWN.id)} {...more(OWN.id, OWN.title)} onAction={() => hear(OWN.id)} label={`${OWN.title}. ${OWN.line}`} />
          <Row title="No Music" ticked={music === 'none'} onPress={() => choose('none')} />
        </Rows>
      </Section>
      {keptSongs().length ? <Section title="Your songs"><Panel>{rows}</Panel></Section> : null}
      <Section title="Composed for this match" footer={voiced ? 'ElevenLabs composes the one you choose to follow this reel’s story, page by page, with your credits. It takes a minute or two. Keep it to use it in other reels.' : 'ElevenLabs composes the one you choose to follow this reel’s story. It needs your ElevenLabs key, on a plan that includes music.'}>
        <Rows>
          {voiced ? null : <Row title="ElevenLabs" value="Set Up in Settings" opens onPress={() => go('connect', 'elevenlabs')} label="ElevenLabs key, set up in Settings" />}
          {GENRES.map((g) => {
            const shown = open === g.id;
            const of = g.songs.find((x) => x.id === music);
            return (
              <View key={g.id}>
                <Row title={g.title} detail={g.line} value={of && !shown ? of.title : null} right={<Turning open={shown} />} expanded={shown} onPress={() => { tick(); setOpen(shown ? null : g.id); }} label={`${g.title}. ${g.line}${of ? ` ${of.title} chosen.` : ''}`} />
                <Unfold open={shown}>{g.songs.map(one)}</Unfold>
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
  one: { paddingLeft: 14 }, // a genre's styles stand in from it
  telling: { paddingVertical: 14, paddingHorizontal: 18 },
  told: { lineHeight: 26 },
  waiting: { opacity: 0.45 },
  log: { gap: 8, alignSelf: 'stretch' },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  mark: { width: 18, height: 26, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  said: { flex: 1 },
  under: { marginTop: 10, marginHorizontal: 18 },
});
