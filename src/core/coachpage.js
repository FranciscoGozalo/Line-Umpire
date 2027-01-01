/* Coach's Notes on the page, written by Apple's model (coaching.js), marked as they are, or Umpire's own (coach.js coachOf's): after every figure, on a page of its own,
   so that they can be left out whole. What to work on is a chart of its figure and what it comes to, then what to do about it in four steps; what is good
   already; what it is too soon to say; and the next match in a few lines, to be read on the way to it. */
import { INK, SOFT, WIDE, esc, laid } from './paper.js';
import { MARK, MARKED } from './stars.js';

export const COACH = 'Coach’s Notes';
const SAY = 13.5; // the size of its paragraphs
const say = (t, marked) => ({ h: laid(t, SAY, WIDE - (marked === true ? 22 : 0)) * 20 + 10, html: `<p class="say">${marked === true ? MARK : ''}${esc(t)}</p>` });
const add = (parts) => ({ h: parts.reduce((n, p) => n + p.h, 0), html: parts.map((p) => p.html).join('') });
const head = (t) => ({ h: 28, html: `<h3 class="note">${esc(t)}</h3>` });

const LEAST = 0.07; // of the bar, and it has room for its number
// a figure in its parts, as wide as each is many: what each is stands under it, over as many lines as it needs
function chartOf({ title, parts }) {
  const shown = parts.filter(([n]) => n > 0);
  const all = shown.reduce((n, [v]) => n + v, 0);
  const wide = shown.map(([n]) => Math.max(LEAST, n / all));
  const sum = wide.reduce((a, b) => a + b, 0);
  const deep = Math.max(...shown.map(([, name], i) => laid(name, 12, (wide[i] / sum) * WIDE - 4)));
  return {
    h: 16 + 6 + 34 + 5 + deep * 16 + 12,
    html: `<figure class="count"><figcaption>${esc(title)}</figcaption><div class="stack">${shown.map(([n, , ink], i) => `<i class="${ink}" style="flex:${wide[i].toFixed(3)}">${n}</i>`).join('')}</div><div class="keys">${shown.map(([, name], i) => `<span style="flex:${wide[i].toFixed(3)}">${esc(name)}</span>`).join('')}</div></figure>`,
  };
}
const STEP = WIDE - 28 - 104 - 14; // how wide what a step says is
function stepsOf(steps) {
  const each = steps.map(([, t]) => laid(t, 12.5, STEP) * 18 + 20);
  return { h: each.reduce((a, b) => a + b + 1, 0) + 4, html: `<div class="steps">${steps.map(([what, how]) => `<div class="step"><b>${esc(what)}</b><p>${esc(how)}</p></div>`).join('')}</div>` };
}
const ROW = WIDE - 172;
const planOf = (plan) => ({ h: plan.reduce((n, [when, what]) => n + Math.max(laid(what, 13, ROW), laid(when, 13, 144)) * 18 + 19, 0), html: `<table class="plan">${plan.map(([when, what]) => `<tr><th>${esc(when)}</th><td>${esc(what)}</td></tr>`).join('')}</table>` });

export function notesOf({ opening, work, strength, soon, plan, none = null, apple = false }) {
  const foot = apple ? 'Written by Apple Intelligence, which read your figures and what coaches generally advise. It can make mistakes, and it can’t see your strokes.' : 'From your figures and what coaches generally advise. Umpire can’t see your strokes.';
  const parts = [
    { ...add([{ h: 34, html: `<h2>${COACH}</h2>` }, say(opening, !!apple)]), fresh: true },
    work ? add([head(`${work.sure ? 'Work on one thing' : 'One thing to look at'}: ${work.title}`), chartOf(work.chart), ...[...work.says, work.yet].filter(Boolean).map((t) => say(t))]) : null,
    work ? stepsOf(work.steps) : null,
    !work && none ? add([head('What to work on'), say(none)]) : null,
    strength ? add([head(`Use your strength: ${strength.title}`), say([strength.says, strength.then].filter(Boolean).join(' '))]) : null,
    soon ? add([head('Too soon to say'), say(soon)]) : null,
    plan.length ? add([head('Your next match'), planOf(plan)]) : null,
    { h: laid(foot, 10, WIDE) * 14 + 8, html: `<p class="foot">${apple ? MARK : ''}${foot}</p>` },
  ].filter(Boolean);
  // the last line stays with what is over it
  const last = parts.pop();
  parts.push(add([parts.pop(), last]));
  return parts;
}

export const NOTES = `
${MARKED}
h3.note{font-size:15px;line-height:20px;height:20px;color:${INK};letter-spacing:-.2px;margin-bottom:8px}
.count{margin:0 0 12px}.count figcaption{font-size:12px;line-height:16px;color:${SOFT};margin-bottom:6px}
.stack{display:flex;gap:2px}.stack i{font-style:normal;font-weight:700;font-size:15px;line-height:34px;height:34px;text-align:center;font-variant-numeric:tabular-nums}.stack i:first-child{border-radius:8px 0 0 8px}.stack i:last-child{border-radius:0 8px 8px 0}.stack i:only-child{border-radius:8px}
.stack .own{background:var(--own);color:#fff}.stack .grey{background:#B9BFBA;color:${INK}}.stack .dark{background:${INK};color:#fff}
.keys{display:flex;gap:2px;margin-top:5px}.keys span{font-size:12px;line-height:16px;text-align:center}
.steps{border-radius:12px;background:var(--wash);padding:2px 14px}.step{padding:10px 0;display:flex;gap:14px}.step+.step{border-top:1px solid rgba(15,21,18,.1)}.step b{flex:0 0 104px;font-size:12.5px;line-height:18px;color:var(--deep)}.step p{flex:1;font-size:12.5px;line-height:18px}
.plan{width:100%;border-collapse:collapse;font-size:13px;line-height:18px}.plan th,.plan td{border-top:1px solid rgba(15,21,18,.12);padding:9px 0;text-align:left;vertical-align:top}.plan th{width:158px;padding-right:14px;font-weight:600;color:var(--deep)}
`;
