/* A trailer's script asked of Claude, and its answer read. The request is the Messages API's own (raw, as Anthropic's
   library doesn't support React Native). What it is sent is the plot (trailer.js plotOf): the score's facts, with {A} and
   {B} for whoever played, so no name and nothing the Watch measured leaves the iPhone. What comes back is checked, sent
   back with what is wrong with it, twice at most, and otherwise not used. */
import { ARCS, LIMITS, TONES, checked, placeholders, seedOf } from './trailer.js';

export const MODEL = 'claude-opus-5-6';
const VERSION = '2026-10-21';
const FALLBACK = 'server-side-fallback-2026-07-01';

const RULES = `You write trailers for real tennis matches between friends. Someone has just come off court; the trailer plays over a short reel they will share. A narrator with a deep, unhurried voice speaks a few lines over music, cut against recordings of what the umpire called during that match.

Write a film trailer, not a match report. A report lists what happened in order and explains it. A trailer picks one story, leaves most of the match out and makes people want the ending:
- One idea a line. Fragments are good. Let the full stops do the work.
- Withhold. Make them wait for the thing they want to know.
- Let the umpire carry the facts wherever a call can. If a call says the score, the narrator doesn't.
- Turn once, hard. The line before the turn is the quietest.
- A number earns its place only when it is startling. Two or three in the whole trailer, not one in every line.
- The last line, after the final call, is the one people repeat: short, a little unexpected, and true. It never sums up.
- Vary the rhythm. If two lines running have the same shape, break one.
- Use the umpire as the other half of a double act: ask what a call answers, undercut a call in two or three words, or say a word at the start and bring it back at the end meaning something else.

It has to be true. All you know is the score, so say nothing about shots, weather, crowds, moods or effort, and nothing that implies them. Never invent a number. Be generous to whoever lost: they are friends, and they will hear it.

How a script is made. It is a list of beats, each one of:
- narrator: \`line\` is what is said, \`facts\` the ids of the facts it rests on (every number in the line must be one of theirs, in words, never figures; [] for a line with no number), \`tone\` how it is said (${TONES.join(', ')}). \`call\` is "".
- umpire: \`call\` is the id of a recorded call, played as it is. \`line\` is "", \`facts\` [], \`tone\` "low".
- silence: the music drops away for a moment. At most one, right before the turn. Same empty fields.

Open on the narrator. Use ${LIMITS.beats[0]} to ${LIMITS.beats[1]} beats, ${LIMITS.umpire[0]} to ${LIMITS.umpire[1]} calls in the order given with a line or the silence between any two, and ${LIMITS.words[0]} to ${LIMITS.words[1]} narrator words in all, no line over ${LIMITS.line}. British English. Say "they", never he or she. Give no time of day.`;

// Where a telling starts from, so that no two begin alike: each match takes one, and Write Another the next.
const WAYS = [
  'Open on how long it took, or how little separated them.',
  'Open in the middle, at the worst or tightest moment, with no introduction.',
  'Open on what it looked like it was going to be.',
  'Open with a single word or two, alone.',
  'Open on the two sides, not on the match.',
  'Open with a question nobody has answered yet.',
  'Open on one number and don’t explain it until later.',
];
const PAST = 6;
const TRIES = 3;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['beats'],
  properties: {
    beats: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['who', 'line', 'facts', 'tone', 'call'],
        properties: {
          who: { type: 'string', enum: ['narrator', 'umpire', 'silence'] },
          line: { type: 'string' },
          facts: { type: 'array', items: { type: 'string' } },
          tone: { type: 'string', enum: TONES },
          call: { type: 'string' },
        },
      },
    },
  },
};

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

/* What is asked for a plot. turn: how many have been written for this match before. before: the lines of trailers already
   made on this iPhone (as they were written, names left out), the latest first, so that this one is not like them. */
export function askFor(plot, { turn = 0, before = [] } = {}) {
  const arc = ARCS[plot.arc];
  const used = before.slice(0, PAST).filter((lines) => lines.length).map((lines) => `- ${lines[0]} … ${lines[lines.length - 1]}`);
  return [
    `The story of this match: ${arc.title}. ${arc.how}`,
    arc.secret ? 'Nobody watching knows who won until the umpire’s last call. Don’t let a line give it away before then.' : plot.over ? 'Who won needn’t be a secret, but the umpire’s last call is still what says it.' : 'Nobody won. Don’t suggest anyone did.',
    `For this telling: ${WAYS[(seedOf(plot) + turn) % WAYS.length]}`,
    `Who played (${plot.doubles ? 'two pairs' : 'two players'}):\n${whoPlays(plot)}`,
    `The facts, by id. Use few of them:\n${plot.facts.map((f) => `- ${f.id}: ${f.text}`).join('\n')}`,
    `The umpire’s calls, by id, in the order they were made:\n${plot.calls.map((c) => `- ${c.id}: “${c.words}” (${c.when})`).join('\n')}`,
    plot.over ? `End on ${plot.calls.find((c) => c.last).id}, then one last line.` : 'There is no last call: end on a line that leaves it open.',
    used.length ? `Already made for these people. Don’t open or close like any of them:\n${used.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}
const again = (problems) => `That can’t be used yet:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nWrite it again, whole, with those put right and as good or better.`;

// The request for a conversation so far.
export function requestFor(messages, key) {
  return {
    url: 'https://api.anthropic.com/v1/messages',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': VERSION, 'anthropic-beta': FALLBACK },
    body: { model: MODEL, max_tokens: 16000, system: RULES, output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } }, fallbacks: 'default', messages },
  };
}
// The same for somewhere that takes only what is said, each turn as text.
export const askedPlainly = (messages) => messages.map((m, i) => ({ role: m.role, content: i ? (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)) : `${RULES}\n\nReply with only the JSON: {"beats": [{"who", "line", "facts", "tone", "call"}, …]}.\n\n${m.content}` }));

// The script in an answer, or null where there is none to be had from it.
export function scriptIn(answer) {
  if (!answer || answer.stop_reason !== 'end_turn' || !Array.isArray(answer.content)) return null;
  const text = answer.content.filter((b) => b && b.type === 'text').pop();
  try { return JSON.parse(text.text); } catch (e) { return null; }
}

/* Asks for a trailer and checks it: { state: 'ready', beats }, or { state, problems } where state is what asking came back
   with, or 'unusable' (none of its tries would pass). ask(messages) sends the conversation so far and answers
   { script, said (its answer, to be sent back as it came) }, or { state } when there was no answer to be had. */
export async function trailerBy(ask, plot, { turn = 0, before = [] } = {}) {
  const messages = [{ role: 'user', content: askFor(plot, { turn, before }) }];
  let problems = [];
  for (let n = 0; n < TRIES; n++) {
    const { state, script, said } = await ask(messages);
    if (state) return { state, problems };
    if (!script) { problems = ['There was no script in the answer.']; continue; }
    const read = checked(script, plot);
    if (read.ok) return { state: 'ready', beats: read.beats, problems: [] };
    problems = read.problems;
    // its answer goes back exactly as it came, then what is wrong with it
    messages.push({ role: 'assistant', content: said }, { role: 'user', content: again(problems) });
  }
  return { state: 'unusable', problems };
}

/* The same from Claude itself, with the person's own key. No answer is 'refused' (the key), 'busy' (too many asked for, or
   the account has run out) or 'offline'. fetch: the app's own, with its time limit. */
export const writeTrailer = (plot, { key, fetch, ...telling }) => trailerBy(async (messages) => {
  try {
    const { url, headers, body } = requestFor(messages, key);
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (res.status === 401 || res.status === 403) return { state: 'refused' };
    if (res.status === 402 || res.status === 429) return { state: 'busy' };
    if (!res.ok) return { state: 'offline' };
    const answer = await res.json();
    return { script: scriptIn(answer), said: answer.content };
  } catch (e) {
    return { state: 'offline' };
  }
}, plot, telling);
