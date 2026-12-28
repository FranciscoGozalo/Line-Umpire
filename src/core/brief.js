/* A reel's story asked of Claude, and its answer read. The request is the Messages API's own (raw, as Anthropic's library doesn't
   support React Native).

   Claude is given the whole match, game by game, and the pages of this reel as they will be seen and heard: only those ticked,
   what each shows, and what the umpire calls on it. It works out what the match was about, then what each page adds to that,
   and only then writes the lines, all in one answer and in that order (Francisco, 26 December 2026: "The AI API, should assess
   all selected sections and match data to build the story before it provides the section texts"). So a reel of other pages is
   another story, and is asked for afresh.

   No name leaves the iPhone, {A} and {B} standing for whoever played, and nothing the Watch measured. What comes back is checked
   (story.js), sent back with what is wrong with it, and at the last try used without the lines that are untrue. */
import { gamesIn } from './log.js';
import { sideLabels } from './match.js';
import { inPages } from './reel.js';
import { listen, stepIn } from './stream.js';
import { styleOf } from './styles.js';
import { ARCS, LIMITS, TONES, checked, numbersIn, placeholders, seedOf, titleOf, wordsFor } from './story.js';

export const MODEL = 'claude-opus-5-6';
const VERSION = '2026-10-21';
const FALLBACK = 'server-side-fallback-2026-07-01';

// what may be said of when and where it was played, by what is known of it (conditions.js)
const settingFor = (scene) => {
  const { weather, part, indoors } = scene || {};
  if (weather) return `You are told the weather, by the hour, and the time of day. Let them in: this match happened somewhere, and one good touch early on puts the listener there. If it earns it, come back to it at the end. Say only what you were given of it, and never that it did anything to a point, a game or a player: nobody measured that.`;
  if (part) return `You are told the part of the day${indoors ? ', and that it was indoors' : ''}: one touch of it, early on, puts the listener there ("one afternoon"). Say nothing about the weather.`;
  return 'Say nothing about the weather, and give no time of day.';
};

const rulesFor = (style, lines, scene) => `You tell the story of a real tennis match between friends, in a reel of about a minute that one of them will share. The reel is a row of pages. Each page shows some of the match's figures, and over it a narrator says one line, which is also the page's headline. Between the lines you hear recordings of what the umpire called during that match.

Someone who wasn't there should be able to close their eyes, hear your lines one after another, once, and then say what happened, in the order it happened, and why it was worth telling. That is the test. A row of good lines that don't need each other fails it. So does a clever one that has to be read twice.

Work in this order, and answer in it:

1. \`story\`: read everything first, the match game by game and what each page will show. Then say in two or three plain sentences what this match was about: what happened, and the one thing that sets it apart from every other match with that score. Look for what the score hides, what nearly happened, where it stopped being one match and became another, and what kept coming back. Say it as you would to a friend who asks how it went: who was ahead, when that changed, how near it came to going the other way, and how it ended.
2. \`title\`: two to four words, the name of that story.
3. \`plan\`: for every page, in order, what it adds to the story and how it follows from the page before it: because of it, in spite of it, what it led to. A line is about what its page shows: whoever looks up must see what they are hearing. Where a page adds little, say what it shows in a few plain words and go on. Keep to the order things happened in. The pages of figures count the whole match: over them, say what lay behind the way it went, and leave what came last to the pages that show it.
4. \`lines\`: then write them, as one telling.

The lines:
- Write for the ear. A line is heard once, at the pace of speech: whole, plain sentences, each with its own subject and its own verb, joined by words and never by a semicolon or a colon, which nobody can hear. Leave nothing for the listener to fill in: "and {A} were never more than one point ahead", not "and {A} just one". No shorthand, nothing that only makes sense on the page.
- The story has to be in the lines. When you have them, read them without the story and the pages: is everything in your \`story\` said by one of them? Who was ahead and when, how near it came to going the other way, where it turned, how it ended. What no line says, the listener never learns.
- Say a number with what it counts and whose it is: "never more than one point ahead", not "peaked at one". If the story hangs on a number or a phrase that comes back at the end, the listener has to know what it meant the first time they hear it.
- A moment has its place in the match. Say when it was, the set and the score where that helps, so that the listener always knows where they are.
- Each one picks up where the last left off: answers it, doubts it, or pays it off. Speak as people do when they tell a story: "but", "so", "and then", "still", "they", "that was". A joining word has to be true: "so" and "because" only where the games show one thing leading to the other, "then" only for what came next. A page of figures counts the whole match: it didn't happen "then", and nothing follows from it "hence" or "therefore". What you raise early has to come back: the last line lands on the first.
- Name a pair where they come in, and again where the listener could lose track of who is meant. In between, "they" will do: both pairs named in every line is a list of names.
- Say who, and say what happened. Most lines should be ones that only this match could have. Never write a line that would fit any match ("What a match", "This is it", "Now those are numbers", "Where is this going?"): on the page it is a caption with nothing in it.
- The figures are on the screen, so don't read the table out. Over a page of figures, take the one that matters to your story and say what it meant for these players; leave the rest to the eye. A line that lists two or three figures is the table read out. A score, or a count that makes the point, is welcome when the story needs it: "Six chances to break, and none of them taken."
- "turn" and "turned" are one moment in two halves. "turn" says where the match stood, who had what in their hands, and what it would have meant. Then the umpire is heard, and the point is played. "turned" is a few words: what happened.
- "after" comes once the umpire has called the result. It closes the story you opened.
- No line over ${LIMITS.line} words, and no more than ${wordsFor(lines)} in all ${lines} of them. Some should be very short.

An example, of another match, to show how lines hold together. Borrow none of its words:
  meet: "{B} had beaten {A} three times out of three."
  sets: "One set in, it was going the same way."
  flow: "Then the line stops falling. Look where."
  pressure: "From there, {B} kept getting chances to finish it. Seven of them."
  turn: "This was the last. Take it, and that makes four."
  turned: "{A} hung on."
  after: "Three out of four, then."
Each needs the one before it, the count that opens the story closes it, and nothing in it would be true of another match.

It is told in a style: ${style.title}. ${style.write}
The style is how it is said. The story comes first, and in any style it must still be possible to follow what happened.

It has to be true. All you know is the score and, where they are given, the faults, aces and winners counted, so say nothing about how any other point was won, or about crowds, moods or how hard anyone worked, and nothing that implies them. A page that shows what the Watch measured is the one exception, and only to point at it. ${settingFor(scene)} Every number you say must be one you were given, written in words. Before you say that one thing came during, after or because of another, find it in the games: two figures on two pages needn’t have anything to do with each other. Be generous to whoever lost: they are friends, and they will hear it. British English. Say "they", never he or she. Never say “night”.

\`tone\` is how a line is said, within the style: ${TONES.join(', ')}.`;

const STOPPED = 'It was stopped before anyone won. Don’t suggest anyone did.';
const RETIRED = 'One side couldn’t go on, so the other won it as it stood. The pages show that. Never say or guess why.';
const PAST = 6;
const TRIES = 3;

const text = { type: 'string' };
const list = (properties) => ({ type: 'array', items: { type: 'object', additionalProperties: false, required: Object.keys(properties), properties } });
const schemaFor = (slots) => {
  const slot = { type: 'string', enum: slots };
  const properties = { story: text, title: text, plan: list({ slot, adds: text }), lines: list({ slot, line: text, tone: { type: 'string', enum: TONES } }) };
  return { type: 'object', additionalProperties: false, required: Object.keys(properties), properties };
};

// Who is playing, for whoever writes: which names there are, and how to speak of a side that has none.
function whoPlays(plot) {
  const names = placeholders(plot);
  return ['A', 'B'].map((x) => {
    const s = plot.sides[x];
    const role = !plot.over && !plot.retired ? (x === 'A' ? 'One side' : 'The other') : x === 'A' ? 'Whoever won' : 'Whoever lost';
    if (!s.name) return `${role} gave no name: say “${s.call}”.`;
    const each = s.players.map((_, i) => `{${x}${i + 1}}`).filter((p) => names.includes(p));
    return `${role}: write {${x}}, ${s.many ? 'a pair, so it takes a plural verb (“{' + x + '} were”)' : 'one player, so it takes a singular verb (“{' + x + '} was”)'}${each.length ? `; on their own, ${each.join(' and ')}` : ''}.`;
  }).join('\n');
}
const SAYS = { turn: ' (before the umpire’s call)', turned: ' (once the point is won)', after: ' (once the umpire has called the result)' };

/* What there is to tell a reel from: { slots (reel.js slotsFor), pages, games, known (every number in it) }. */
export function tellable(match, plot, chosen, { umpire = true } = {}) {
  const key = (side) => (side === plot.a ? 'A' : 'B');
  const pages = inPages(match, plot, chosen, { umpire });
  const games = gamesIn(match, sideLabels(match.setup).map((label, side) => (plot.sides[key(side)].name ? `{${key(side)}}` : label)));
  const all = [...plot.facts.map((f) => f.text), ...games, ...pages.flatMap((p) => [p.shows, ...p.calls])];
  // a hundred is there for a share said out loud: “sixty-four in every hundred”
  return { slots: pages.flatMap((p) => p.slots), pages, games, known: new Set([...plot.facts.flatMap((f) => f.numbers), ...all.flatMap(numbersIn), 1, 2, 100]) };
}

/* What is asked for a plot and what there is to tell of it. turn: how many have been written for this match before. before: the
   lines of reels already made on this iPhone (names left out), the latest first, so that this one is not like them. style: how
   it is told (styles.js), each telling of it from a place of its own. */
export function askFor(plot, { pages, games }, { turn = 0, before = [], style } = {}) {
  const arc = ARCS[plot.arc];
  const { title, ways } = styleOf(style);
  const used = before.slice(0, PAST).filter((lines) => lines.length).map((lines) => `- ${lines.join(' / ')}`);
  return [
    `Who played (${plot.doubles ? 'two pairs' : 'two players'}):\n${whoPlays(plot)}`,
    `The match, game by game:\n${games.join('\n')}`,
    `More that is true of it:\n${plot.facts.map((f) => `- ${f.text}`).join('\n')}`,
    `A place to start, unless you find a better one: ${arc.title}. ${arc.how}`,
    plot.retired ? RETIRED : !plot.over ? STOPPED : plot.secret ? 'Nobody watching knows who won until the umpire’s last call, and the pages before it don’t show it. Only “after” may say it, and a hint says it too: “that usually settles it” or “or so it seemed”, said of one side, tells the listener who lost.' : 'The pages show who won early on, so that is no secret. The story is in how.',
    `This reel’s pages, in the order they are seen:\n${pages.map((p) => `- ${p.title}. It shows: ${p.shows}${/[.”]$/.test(p.shows) ? '' : '.'}${p.calls.length ? ` The umpire is heard${p.slots.length === 1 && p.id !== 'result' ? ' after your line' : ''}: ${p.calls.map((c) => `“${c}”`).join(' ')}` : ''}\n  Your ${p.slots.length > 1 ? 'lines' : 'line'}: ${p.slots.map((s) => `${s}${SAYS[s] || ''}`).join(', then ')}`).join('\n')}`,
    `The style: ${title}. For this telling: ${ways[(seedOf(plot) + turn) % ways.length]}`,
    used.length ? `Already told to these people. Tell this one differently:\n${used.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}
// The same again, with what it wrote and what was wrong with it.
const again = (first, { lines }, problems) => `${first}\n\nYou have already written this:\n${lines.map((l) => `${l.slot}: ${l.line}`).join('\n')}\n\nIt can’t be used yet:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nPut those right, and change whatever has to change around them so that it is still one story.`;

// Which models a key may use: asked to see whether the key works, and costs nothing.
export const MODELS = { url: 'https://api.anthropic.com/v1/models?limit=1', headers: (key) => ({ 'x-api-key': key, 'anthropic-version': VERSION }) };
export function requestFor(content, slots, key, style, scene) {
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': VERSION, 'anthropic-beta': FALLBACK },
    body: { model: MODEL, max_tokens: 20000, stream: true, system: rulesFor(styleOf(style), slots.length, scene), output_config: { effort: 'high', format: { type: 'json_schema', schema: schemaFor(slots) } }, fallbacks: 'default', messages: [{ role: 'user', content }] },
  };
}
/* The same for somewhere that takes only what is said, as text: any AI's own app, to be copied there and its answer pasted back
   (Francisco, 26 December 2026: "allow the app to copy the prompt you would send to claude api and let the user use his own AI,
   claude or otherwise and paste back the output"). The shape of the answer comes last, where it is least likely to be lost. */
export const askedPlainly = (content, slots, style, scene) => `${rulesFor(styleOf(style), slots.length, scene)}

${content}

Answer with this JSON alone, in one code block, with nothing before or after it. A page's name is its \`slot\`, and there is one line for each of these: ${slots.join(', ')}. Leave {A} and {B} as they are written here.

{"story": "…", "title": "…", "plan": [{"slot": "${slots[0]}", "adds": "…"}], "lines": [{"slot": "${slots[0]}", "line": "…", "tone": "…"}]}`;
/* What is in an answer copied from there, or null (what was asked, copied back, among them): whatever is said around the JSON left out, and what a chat's own typesetting
   does to it (curled quotes, hard spaces, a comma too many) put right. */
export function scriptFrom(copied) {
  const said = String(copied || '');
  const from = said.search(/\{\s*["“”]/);
  const json = from < 0 ? '' : said.slice(from, said.lastIndexOf('}') + 1).replace(/[\u00a0\u202f]/g, ' ');
  for (const tidy of [(x) => x, (x) => x.replace(/,(\s*[}\]])/g, '$1'), (x) => x.replace(/[“”]/g, '"').replace(/,(\s*[}\]])/g, '$1')]) {
    try { const script = JSON.parse(tidy(json)); return Array.isArray(script.lines) && script.title !== '…' ? script : null; } catch (e) { /* not as it stands */ }
  }
  return null;
}

// What is in an answer, or null where there is nothing to be had from it.
export function scriptIn(answer) {
  if (!answer || answer.stop_reason !== 'end_turn' || !Array.isArray(answer.content)) return null;
  const said = answer.content.filter((b) => b && b.type === 'text').pop();
  try { return JSON.parse(said.text); } catch (e) { return null; }
}

/* A telling that still holds without the lines that can't be used: it opens and closes, its turning point has both halves or
   neither, and no more than one in four is gone. A page without its line shows its figures alone. */
function without(read, slots) {
  const gone = new Set([...read.wrong, ...slots.filter((s) => !read.lines.some((l) => l.slot === s))]);
  if (gone.has('turn') !== gone.has('turned')) { gone.add('turn'); gone.add('turned'); }
  return gone.has(slots[0]) || gone.has('after') || gone.size * 4 > slots.length ? null : read.lines.filter((l) => !gone.has(l.slot));
}

/* Asks for the story and checks it: { state: 'ready', lines, title, story }, or { state, problems } where state is what asking
   came back with, or 'unusable' (nothing in its tries would do). ask(content) answers { script }, or { state } when there was no
   answer to be had. onStep: told how far it is (stream.js). */
export async function storyBy(ask, plot, tell, { onStep = () => {}, ...telling } = {}) {
  const first = askFor(plot, tell, telling);
  let content = first;
  let read = null;
  let problems = [];
  for (let n = 0; n < TRIES; n++) {
    const { state, script } = await ask(content);
    if (state) return { state, problems };
    if (!script) { problems = ['There was no story in the answer.']; if (n < TRIES - 1) onStep({ at: 'again', n: 0 }); continue; }
    read = checked(script, plot, tell.slots, tell.known);
    const done = (lines) => ({ state: 'ready', lines, title: titleOf(script.title, plot), story: String(script.story || ''), problems: read.problems });
    if (read.ok) return done(read.lines);
    problems = read.problems;
    if (n === TRIES - 1) { const left = without(read, tell.slots); if (left) return done(left); }
    content = again(first, read, problems);
    if (n < TRIES - 1) onStep({ at: 'again', n: Math.max(1, new Set(problems.map((p) => p.split(':')[0])).size) });
  }
  return { state: 'unusable', problems };
}

/* The same of an answer pasted: { state: 'ready', lines, title }, 'unread' where there is no story in it, or 'unusable'. fix:
   what to ask next where something in it can't be used (null: nothing), as one prompt whole, so that it does in a new chat too.
   A story good but for a line or two is used without them, as Claude's is at its last try. */
export function readPasted(copied, plot, tell, telling = {}) {
  const script = scriptFrom(copied);
  if (!script) return { state: 'unread', fix: null };
  const read = checked(script, plot, tell.slots, tell.known);
  const lines = read.ok ? read.lines : without(read, tell.slots);
  const left = lines ? tell.slots.length - lines.length : 0; // how many go without
  const fix = lines && !left ? null : askedPlainly(again(askFor(plot, tell, telling), read, read.problems), tell.slots, telling.style, plot.scene);
  return lines ? { state: 'ready', lines, title: titleOf(script.title, plot), left, fix } : { state: 'unusable', fix };
}

/* What an answer that isn't one means: 'refused' (the key), 'spent' (the account has no credit: a 402, or a 400 that says
   so), 'busy' (too many asked for) or 'failed' (anything else). */
export const troubleOf = (status, said = '') => {
  if (status === 402 || (status === 400 && /credit balance/i.test(said))) return 'spent';
  if (status === 401 || status === 403) return 'refused';
  return status === 429 || status === 529 ? 'busy' : 'failed';
};

// The same of an answer that broke off: the kind of error it did so with.
const brokeOff = (type) => ({ overloaded_error: 'busy', rate_limit_error: 'busy', billing_error: 'spent', authentication_error: 'refused', permission_error: 'refused' }[type] || 'failed');

/* The same from Claude itself, with the person's own key: troubleOf's when it can't answer, 'offline' when it couldn't be reached,
   'lost' when the connection went after it had begun. post(url, headers, body, { onOpen(status), onText(all of it so far) })
   answers { status, text }, and waits as long as that takes (src/patient.js). */
export const writeStory = (plot, tell, { key, post, onStep = () => {}, ...telling }) => {
  let first = true; // tried again, it is one step until it is writing: connecting and reading have been said
  return storyBy(async (content) => {
    const step = first ? onStep : (s) => { if (s.at === 'lines') onStep(s); };
    let open = false;
    step({ at: 'connecting' });
    try {
      const { url, headers, body } = requestFor(content, tell.slots, key, telling.style, plot.scene);
      const coming = listen(tell.slots.length, step);
      const res = await post(url, headers, JSON.stringify(body), { onOpen: (status) => { open = status === 200; if (open) step({ at: 'reading' }); }, onText: (text) => { if (open) coming.take(text); } });
      first = false;
      if (res.status !== 200) return { state: troubleOf(res.status, res.text) };
      // read whole, whatever was made of it on the way
      const whole = listen(tell.slots.length);
      whole.take(`${res.text}\n`);
      return whole.trouble ? { state: brokeOff(whole.trouble) } : { script: scriptIn(whole.answer()) };
    } catch (e) {
      return { state: open ? 'lost' : 'offline' };
    }
  }, plot, tell, { ...telling, onStep });
};

/* The same from Apple's model on its servers, with no key (modules/umpire/ios/Teller.swift): 'limit' once its daily use is up, 'offline',
   'busy', 'refused' (it wouldn't write it) or 'failed'. ask({ rules, content, slots, tones, onText(all of it so far) }) answers
   { text } or { state }. */
export const writeWithApple = (plot, tell, { ask, onStep = () => {}, ...telling }) => {
  let first = true;
  return storyBy(async (content) => {
    if (first) onStep({ at: 'connecting' });
    const again = !first;
    first = false;
    const onText = (text) => { const step = stepIn(text, tell.slots.length); if (step && (!again || step.at === 'lines')) onStep(step); };
    const { state, text } = await ask({ rules: rulesFor(styleOf(telling.style), tell.slots.length, plot.scene), content, slots: tell.slots, tones: TONES, onText });
    return state ? { state } : { script: scriptFrom(text) };
  }, plot, tell, { ...telling, onStep });
};
