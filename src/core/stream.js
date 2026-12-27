/* An answer of Claude's as it arrives, so that whoever waits for it sees it coming (Francisco, 26 December 2026: "add a log message
   to the loading bar to confirm connection established, etc. just so that the user knows things are moving"). Every step is
   something that has happened: nothing here goes by the clock.

     'connecting'   asked, and nothing heard yet
     'reading'      Claude has answered, and is thinking: it sends a sign of life about once a second
     'story'        it is writing what the match was about      'plan'   what each page adds to that
     'lines'        { n, of }: the line it is on                'again'  { n }: its lines were checked, and n of them went back (0: there were none to check)

   listen(of, onStep) → { take(text): everything that has arrived so far, answer(): it as the Messages API gives one that isn't
   streamed, trouble: the kind of error it broke off with, or null }. of: how many lines there are to be. */
// Where a story is, by as much of its JSON as has come; null while there is none.
export function stepIn(said, of) {
  const at = said.search(/"lines"\s*:/);
  if (at >= 0) return { at: 'lines', n: Math.min(of, Math.max(1, (said.slice(at).match(/"line"\s*:/g) || []).length)), of };
  if (/"plan"\s*:/.test(said)) return { at: 'plan' };
  return said.trim() ? { at: 'story' } : null;
}

export function listen(of, onStep = () => {}) {
  let from = 0; // how much of it has been read
  let stop = null;
  let content = [];
  const out = { trouble: null };
  const step = () => { const now = stepIn(content.map((b) => b.text).join(''), of); if (now) onStep(now); };
  const event = (e) => {
    if (e.type === 'message_start') { content = []; onStep({ at: 'reading' }); }
    if (e.type === 'content_block_start') content.push({ type: e.content_block.type, text: e.content_block.text || '' });
    if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') { content[content.length - 1].text += e.delta.text; step(); }
    if (e.type === 'message_delta' && e.delta.stop_reason) stop = e.delta.stop_reason;
    if (e.type === 'error') out.trouble = (e.error || {}).type || 'api_error';
  };
  out.take = (text) => {
    for (let end = text.indexOf('\n', from); end >= 0; end = text.indexOf('\n', from)) {
      const line = text.slice(from, end);
      from = end + 1;
      if (!line.startsWith('data:')) continue;
      let e = null;
      try { e = JSON.parse(line.slice(5)); } catch (x) { /* not one of its events */ }
      if (e) event(e);
    }
  };
  out.answer = () => ({ stop_reason: stop, content });
  return out;
}

// The steps so far with one more: a step already there moves on where it is.
export function stepped(steps, step) {
  const last = steps[steps.length - 1];
  if (last && last.at === step.at) return last.n === step.n ? steps : [...steps.slice(0, -1), step];
  return [...steps, step];
}

// Who writes, as they are named. Apple sends no sign of life while its model thinks, so nothing is said of a connection to it.
export const NAMES = { claude: 'Claude', apple: 'Apple Intelligence' };
// What is said of a step while it is going on, and once it is done.
const WORDS = {
  connecting: (step, who) => (who === NAMES.apple ? [`Waiting for ${who}`, `Heard from ${who}`] : [`Connecting to ${who}`, `Connected to ${who}`]),
  reading: ['Reading the match', 'Read the match'],
  story: ['Finding its story', 'Found its story'],
  plan: ['Planning the pages', 'Planned the pages'],
  lines: ({ n, of }) => [`Writing line ${n} of ${of}`, `Wrote ${n} ${n === 1 ? 'line' : 'lines'}`],
  again: ({ n }, who) => (n ? [`Putting ${n} ${n === 1 ? 'line' : 'lines'} right`, `Asked for ${n} ${n === 1 ? 'line' : 'lines'} to be put right`] : [`Asking ${who} again`, `Asked ${who} again`]),
};
export function saidOf(step, done, who = NAMES.claude) {
  const words = WORDS[step.at];
  return (typeof words === 'function' ? words(step, who) : words)[done ? 1 : 0];
}
