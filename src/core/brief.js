/* The narrator's lines asked of Claude, and its answer read. The request is the Messages API's own (raw, as Anthropic's
   library doesn't support React Native). What it is sent is the plot (story.js plotOf): the score's facts, with {A} and
   {B} for whoever played, so no name and nothing the Watch measured leaves the iPhone. It writes a line for every page the
   match could have (reel.js), so that ticking one later costs nothing. What comes back is checked, sent back with what is
   wrong with it, twice at most, and otherwise not used. */
import { ARCS, LIMITS, TONES, checked, placeholders, seedOf } from './story.js';

export const MODEL = 'claude-opus-5-6';
const VERSION = '2026-10-21';
const FALLBACK = 'server-side-fallback-2026-07-01';

const RULES = `You write the narration for short reels of real tennis matches between friends. Someone has just come off court; the reel is theirs to share. It is made of pages. Each page shows some of the match's figures, and a narrator with a deep, unhurried voice says one line over it, against recordings of what the umpire called during that match. Your line is also the page's headline.

Write a film trailer, not a match report. A report explains the figures. A trailer makes people want the ending:
- The page already shows its numbers. Never read them out: say what they feel like, what they hide, or what is coming.
- One idea a line. Fragments are good. Let the full stops do the work.
- Withhold. Make them wait for the thing they want to know.
- Turn once, hard, at the turning point: "turn" is the quietest line of all, then the umpire, then silence, then "turned", which is two or three words.
- "after" comes when the umpire has called the match. It is the line people repeat: short, a little unexpected, and true. It never sums up.
- A number earns its place only when it is startling. Two or three in all.
- Vary the rhythm. No two lines with the same shape, and no two with the same joke.

People choose which pages to keep, so any of them may be missing: each line has to stand by itself, in order, and none may finish a sentence another began, except "turned" after "turn".

It has to be true. All you know is the score, so say nothing about shots, weather, crowds, moods or effort, and nothing that implies them. Never invent a number. Be generous to whoever lost: they are friends, and they will hear it.

For each page give \`slot\` (its id), \`line\` (what is said), \`facts\` (the ids of the facts it rests on: every number in the line must be one of theirs, in words, never figures; [] for a line with no number) and \`tone\` (how it is said: ${TONES.join(', ')}). No line over ${LIMITS.line} words, most of them three to eight. British English. Say "they", never he or she. Give no time of day.`;

// What each page shows, for whoever writes over it.
const SHOWS = {
  meet: 'who is playing, how often they have met, and the umpire’s first “Play.” Nothing has happened yet',
  sets: 'the sets, one after another as the umpire calls them, the last of them still going',
  flow: 'a line of who was ahead, point by point, from the first to the last but the ending',
  numbers: 'points won, points won on serve, break points won and service games held, both sides compared',
  serve: 'first serves in, points won on first and second serve, double faults, both sides compared',
  players: 'the four players, and how each of them served',
  pressure: 'break points saved and deuce games won, both sides compared',
  runs: 'the most points and the most games in a row, for each side',
  body: 'the calories, heart rate and distance of whoever wore the watch. You aren’t told them: say nothing that depends on them',
  longest: 'the longest game: how many points, deuces and minutes',
  turn: 'the score at the moment it turned. Then the umpire’s call of it, then silence',
  turned: 'the same moment, a second later: what it became',
  last: 'the last game going by, point after point, up to the umpire’s call before the final one',
  after: 'the result. The umpire has just called game, set and match',
};
const STOPPED = { sets: 'the sets, one after another, the last as it was when play stopped', last: 'the last points played, going by one after another', after: 'the score as it stood. Nobody won' };

// Where a telling starts from, so that no two are alike: each match takes one, and Write Another the next.
const WAYS = [
  'Dry. Say less than you know.', 'Tender. These are friends, and it mattered.', 'Suspicious of the scoreboard, as if it were hiding something.', 'As if it had happened a long time ago.',
  'Built on one word that comes back at the end meaning something else.', 'In questions, until the turn. Then none.', 'Very few words. Several pages with three or fewer.',
];
const PAST = 6;
const TRIES = 3;

const schemaFor = (slots) => ({
  type: 'object',
  additionalProperties: false,
  required: ['lines'],
  properties: {
    lines: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['slot', 'line', 'facts', 'tone'],
        properties: { slot: { type: 'string', enum: slots }, line: { type: 'string' }, facts: { type: 'array', items: { type: 'string' } }, tone: { type: 'string', enum: TONES } },
      },
    },
  },
});

// Who is playing, for whoever writes: which names there are, and how to speak of a side that has none.
function whoPlays(plot) {
  const names = placeholders(plot);
  return ['A', 'B'].map((x) => {
    const s = plot.sides[x];
    const role = !plot.over ? (x === 'A' ? 'One side' : 'The other') : x === 'A' ? 'Whoever won' : 'Whoever lost';
    if (!s.name) return `${role} gave no name: say “${s.call}”.`;
    const each = s.players.map((_, i) => `{${x}${i + 1}}`).filter((p) => names.includes(p));
    return `${role}: write {${x}}, ${s.many ? 'a pair, so it takes a plural verb (“{' + x + '} hold”)' : 'one player, so it takes a singular verb (“{' + x + '} holds”)'}${each.length ? `; on their own, ${each.join(' and ')}` : ''}.`;
  }).join('\n');
}

/* What is asked for a plot and its pages' slots (reel.js allSlots). turn: how many have been written for this match before.
   before: the lines of reels already made on this iPhone (as they were written, names left out), the latest first, so that
   this one is not like them. */
export function askFor(plot, slots, { turn = 0, before = [] } = {}) {
  const arc = ARCS[plot.arc];
  const used = before.slice(0, PAST).filter((lines) => lines.length).map((lines) => `- ${lines.join(' / ')}`);
  return [
    `The story of this match: ${arc.title}. ${arc.how}`,
    arc.secret ? 'Nobody watching knows who won until the umpire’s last call. Only “after” may know it.' : plot.over ? 'Who won needn’t be a secret, but the umpire’s last call is still what says it.' : 'Nobody won. Don’t suggest anyone did.',
    `For this telling: ${WAYS[(seedOf(plot) + turn) % WAYS.length]}`,
    `Who played (${plot.doubles ? 'two pairs' : 'two players'}):\n${whoPlays(plot)}`,
    `The facts, by id. Use few of them:\n${plot.facts.map((f) => `- ${f.id}: ${f.text}`).join('\n')}`,
    `The pages, in order. Write one line for each:\n${slots.map((id) => `- ${id}: ${(!plot.over && STOPPED[id]) || SHOWS[id]}`).join('\n')}`,
    used.length ? `Already said to these people. Don’t repeat any of it, or its jokes:\n${used.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}
const again = (problems) => `That can’t be used yet:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nWrite every line again, with those put right and the rest as good or better.`;

// Which models a key may use: asked to see whether the key works, and costs nothing.
export const MODELS = { url: 'https://api.anthropic.com/v1/models?limit=1', headers: (key) => ({ 'x-api-key': key, 'anthropic-version': VERSION }) };
// The request for a conversation so far.
export function requestFor(messages, slots, key) {
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': VERSION, 'anthropic-beta': FALLBACK },
    body: { model: MODEL, max_tokens: 16000, system: RULES, output_config: { effort: 'medium', format: { type: 'json_schema', schema: schemaFor(slots) } }, fallbacks: 'default', messages },
  };
}
// The same for somewhere that takes only what is said, each turn as text.
export const askedPlainly = (messages) => messages.map((m, i) => ({ role: m.role, content: i ? (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)) : `${RULES}\n\nReply with only the JSON: {"lines": [{"slot", "line", "facts", "tone"}, …]}.\n\n${m.content}` }));

// The lines in an answer, or null where there are none to be had from it.
export function scriptIn(answer) {
  if (!answer || answer.stop_reason !== 'end_turn' || !Array.isArray(answer.content)) return null;
  const text = answer.content.filter((b) => b && b.type === 'text').pop();
  try { return JSON.parse(text.text); } catch (e) { return null; }
}

/* Asks for the lines and checks them: { state: 'ready', lines }, or { state, problems } where state is what asking came back
   with, or 'unusable' (none of its tries would pass). ask(messages) sends the conversation so far and answers
   { script, said (its answer, to be sent back as it came) }, or { state } when there was no answer to be had. */
export async function linesBy(ask, plot, slots, telling = {}) {
  const messages = [{ role: 'user', content: askFor(plot, slots, telling) }];
  let problems = [];
  for (let n = 0; n < TRIES; n++) {
    const { state, script, said } = await ask(messages);
    if (state) return { state, problems };
    if (!script) { problems = ['There were no lines in the answer.']; continue; }
    const read = checked(script, plot, slots);
    if (read.ok) return { state: 'ready', lines: read.lines, problems: [] };
    problems = read.problems;
    // its answer goes back exactly as it came, then what is wrong with it
    messages.push({ role: 'assistant', content: said }, { role: 'user', content: again(problems) });
  }
  return { state: 'unusable', problems };
}

/* What an answer that isn't one means: 'refused' (the key), 'spent' (the account has no credit: a 402, or a 400 that says
   so), 'busy' (too many asked for) or 'failed' (anything else). */
export const troubleOf = (status, text = '') => {
  if (status === 402 || (status === 400 && /credit balance/i.test(text))) return 'spent';
  if (status === 401 || status === 403) return 'refused';
  return status === 429 || status === 529 ? 'busy' : 'failed';
};

/* The same from Claude itself, with the person's own key: troubleOf's when it can't answer, 'offline' when it couldn't be
   reached. fetch: the app's own, with its time limit. */
export const writeLines = (plot, slots, { key, fetch, ...telling }) => linesBy(async (messages) => {
  try {
    const { url, headers, body } = requestFor(messages, slots, key);
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) return { state: troubleOf(res.status, res.text ? await res.text() : '') };
    const answer = await res.json();
    return { script: scriptIn(answer), said: answer.content };
  } catch (e) {
    return { state: 'offline' };
  }
}, plot, slots, telling);
