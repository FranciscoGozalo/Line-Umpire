/* How far a story is with whoever writes it, so that whoever waits for it sees it coming (Francisco, 26 December 2026: "add a log message
   to the loading bar to confirm connection established, etc. just so that the user knows things are moving"). Every step is
   something that has happened: nothing here goes by the clock.

     'connecting'   asked, and nothing heard yet
     'story'        it is working out what the match was about      'plan'   what each page adds to that
     'lines'        { n, of }: the line it is on                    'again'  { n }: its lines were checked, and n of them went back (0: there were none to check) */
// Where a story is, by as much of its JSON as has come; null while there is none.
export function stepIn(said, of) {
  const at = said.search(/"lines"\s*:/);
  if (at >= 0) return { at: 'lines', n: Math.min(of, Math.max(1, (said.slice(at).match(/"line"\s*:/g) || []).length)), of };
  if (/"plan"\s*:/.test(said)) return { at: 'plan' };
  return said.trim() ? { at: 'story' } : null;
}

// The steps so far with one more: a step already there moves on where it is.
export function stepped(steps, step) {
  const last = steps[steps.length - 1];
  if (last && last.at === step.at) return last.n === step.n ? steps : [...steps.slice(0, -1), step];
  return [...steps, step];
}

// Who writes, as they are named. Claude wrote with a key of one's own until 29 December 2026: what it wrote is still said to be Claude's.
export const NAMES = { apple: 'Apple Intelligence', claude: 'Claude' };
// What is said of a step while it is going on, and once it is done. Apple sends no sign of life while its model thinks, so nothing is said of a connection to it.
const WORDS = {
  connecting: [`Waiting for ${NAMES.apple}`, `Heard from ${NAMES.apple}`],
  story: ['Finding its story', 'Found its story'],
  plan: ['Planning the pages', 'Planned the pages'],
  lines: ({ n, of }) => [`Writing line ${n} of ${of}`, `Wrote ${n} ${n === 1 ? 'line' : 'lines'}`],
  again: ({ n }) => (n ? [`Putting ${n} ${n === 1 ? 'line' : 'lines'} right`, `Asked for ${n} ${n === 1 ? 'line' : 'lines'} to be put right`] : [`Asking ${NAMES.apple} again`, `Asked ${NAMES.apple} again`]),
};
export function saidOf(step, done) {
  const words = WORDS[step.at];
  return (typeof words === 'function' ? words(step) : words)[done ? 1 : 0];
}
