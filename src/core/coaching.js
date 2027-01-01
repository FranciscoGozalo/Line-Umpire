/* Coach's Notes, all of them written by Apple's model (Francisco, 1 January 2027: "The coach notes, on the .pdf report should all be AI, as it
   will need to interpret the data available first").

     coachedBy(view, { ask, step, until, tell })   → { notes, by }: the notes in the shape coach.js coachOf has them, every word of them the
                                                   model's, or null: then Umpire's own stand, all of them. Never some of each
       ask(what)        has one piece written: { rules, content } → { text, by }, or anything else where it couldn't
       step(n, of)      told as each piece is begun
     evidenceOf(view)   what it reads: every figure, what is usual, and whether this is far from it
     askPiece, readPiece   one piece as it is put to the model, and what came back read against the figures

   It works as a coach would. First it reads: every figure there is, each beside what is usual, and says for itself how the match was won or
   lost, which one thing to work on and why that and not another, and what already works. Then it writes, a piece at a time, from its own
   reading: the opening, the thing to work on, what to do about it in four steps, the strength and how to use it, what it is too soon to
   say, and the plan for the next match.

   What stays Umpire's is what can be worked out and not argued with: the figures, what is usual, how likely chance alone is (coach.js), and the
   chart. It chooses only among what the figures bear out, so that it can't make something of nothing. And it has a coach's handbook beside it
   (KNOWS), what coaches generally advise about each, to choose from and put to this player's figures: a model of this size makes advice
   up where it has nothing to go on. What it writes is read before it is printed: every number one it was given and said of the right thing,
   nobody's stroke described, nothing promised, no word about anyone's body, and the next aim the one worked out for it.

   Never given to it: a name, or anything Apple Watch measured. */
import { beside, coachOf, foundIn, openingOf, orFewer, orMore, soonIn } from './coach.js';
import { sentences, without } from './mend.js';
import { NEVER, STOCK, numbersIn } from './story.js';
import { UNSAID } from './reading.js';
import { untrue } from './conditions.js';

export const TRIES = 3;
export const RULES = 1; // of what it is asked: once it is asked otherwise, what was kept before isn't used (src/coached.js)
const pc = (x) => Math.round((100 * x.won) / x.of);
const up = (s) => s.replace(/^./, (c) => c.toUpperCase());

/* ---------- what it reads ---------- */

// how far a figure is from what is usual, in words it can't take the wrong way round
function beyond(x, usual, good = true) {
  if (x.of < 6) return 'too few to judge';
  const more = orMore(x.won, x.of, usual);
  const less = orFewer(x.won, x.of, usual);
  const [far, near] = [Math.min(more, less) < 0.05, Math.min(more, less) < 0.15];
  if (!near) return 'about usual';
  return `${far ? '' : 'a little '}${(more < less) === good ? 'better' : 'worse'} than usual`;
}
/* Every figure, each in a line: [what it is of (TAGS), the line]. */
export function evidenceOf(view) {
  const found = foundIn(view);
  if (!found) return null;
  const { f } = found;
  const { s, who, side, them, ret, serve, held, broke, chances, faced, level, all, after, big, matches, their } = f;
  const { won = null, tally = { won: 0, played: 0 } } = view;
  const Side = up(side.sub);
  const [Own, Mine, Back] = [`${up(side.own)} serve`, `${up(who.own)} serve`, `${up(side.own)} return`];
  const line = (x, what, usual, good, of = '') => `${what} ${pc(x)}%${of}, ${x.won} of ${x.of}${usual == null ? '' : `, ${beyond(x, usual, good)}`}.`;
  const of = {}; // each by what it is of, for a piece that needs a few of them
  const as = (key, text) => { if (text) of[key] = text; return text; };
  const rows = [
    matches > 1 && tally.played ? `${Side} won ${tally.won} of ${tally.played} matches.` : won === true ? `${Side} won the match.` : won === false ? `${Side} lost the match.` : null,
    as('all', line(all, `Of all the points, ${side.sub} won`)),
    held.of >= 2 && broke.of >= 2 ? `Breaks of serve: ${side.sub === 'you' ? 'you' : 'your side'} ${broke.won}, ${them} ${held.of - held.won}.` : null,
    // on their own serve
    as('held', held.of >= 2 ? `${Own}: held ${held.won} of ${held.of} service games, ${beyond(held, 0.65)}.` : null),
    as('serve', serve.of ? line(serve, `${Own}: won`, null, true, ' of the points') : null),
    as('firstIn', s.known && s.of ? line({ won: s.in, of: s.of }, `${Mine}: first serves that went in,`, 0.6) : null),
    as('first', s.known && s.in ? line({ won: s.w1, of: s.in }, `${Mine}: points won when the first serve went in,`, 0.58) : null),
    as('second', s.known && s.landed > 0 ? line({ won: s.w2, of: s.landed }, `${Mine}: points won when the second serve went in,`, 0.5) : null),
    as('missed', s.known && s.sec ? line({ won: s.dbl, of: s.sec }, `${Mine}: second serves that missed, each a double fault,`, 0.1, false) : null),
    big && big.all >= 2 ? `${Own}: ${big.dbl} of ${big.all} double faults came at deuce or on a break point.` : null,
    // on theirs
    as('broke', broke.of >= 2 ? `${Back}: broke serve in ${broke.won} of ${broke.of} games, ${beyond(broke, 0.35)}.` : null),
    as('ret', ret.of ? line(ret, `${Back}: won`, 0.42, true, ' of the points') : null),
    as('their', their.of >= 6 ? line(their, `${Back}: points won when ${them} missed the first serve,`) : null),
    // and the points that count for more
    as('chances', chances.of ? `Big points: won ${chances.won} of ${chances.of} break points on the return${chances.of < 6 ? ', too few to judge' : `, ${pc(chances)}%`}.` : null),
    as('faced', faced.of ? `Big points: saved ${faced.won} of ${faced.of} break points on ${side.own} serve${faced.of < 6 ? ', too few to judge' : `, ${pc(faced)}%`}.` : null),
    as('level', level.of >= 4 ? line(level, `Big points: at deuce or 30–all, won`, null, true, ' of the points') : null),
    after.of >= 2 ? `Straight after breaking serve: held ${after.won} of ${after.of} service games, too few to judge.` : null,
  ].filter(Boolean);
  return { ...found, rows, of };
}

/* ---------- a coach's handbook ---------- */

/* What coaches generally advise about each, for the model to choose from: why it may be so and how to find out, what to practise, what to do in a
   match. The next aim is worked out (coach.js): a small step from where it is. */
const KNOWS = {
  missed: {
    why: ['Nobody has recorded where the missed serves went, so the first job is to have someone count for one match: into the net, or long.', 'Into the net usually means aiming too low or dropping the head: look up for longer and aim higher over the net.', 'Long usually means too little spin: brush up the back of the ball.', 'Slowing the swing down makes a second serve miss more. Swing as fast as on a first serve and let the spin bring the ball down.'],
    practice: ['Play games with second serves only, each starting at 0–30, so that a miss costs what it costs in a match.', 'Hit second serves into the box in a row, and start the count again after a miss.'],
    match: (d) => (d ? ['On a big point, serve to the T or the body with plenty of spin. Both take away the returner’s angles and bring the partner at the net into the point.', 'Choose the place before walking to the line.'] : ['On a big point, serve into the body with plenty of spin. It has the most room for error and gives the returner no room to swing.', 'Choose the place before walking to the line.']),
    plan: (d) => ['Deuce and break points', `second serve to ${d ? 'the T or the body' : 'the body'}, with spin, decided before walking to the line`],
  },
  attacked: {
    why: ['Watch where the returner stands for the second serve. Stepping in means the ball lands short or sits up.', 'A returner who stays back and still attacks knows where it is coming.'],
    practice: ['Aim second serves at the back third of the box and count only the ones that land there.', 'Play points that start with a second serve, and change where it goes every time.'],
    match: (d) => (d ? ['Move it between the T and the body, and tell your partner which before you serve.', 'Depth does more than pace.'] : ['Move it around: into the body, then wide. The same place twice running lets the returner start early.', 'Depth does more than pace.']),
    plan: () => ['Your second serve', 'deep, and never to the same place twice running'],
  },
  first: {
    why: ['Have someone count the misses for one match: net, long or wide.', 'Into the net, aim higher. Long or wide, take a little pace off and aim nearer the middle of the box.'],
    practice: ['Serve at about three-quarter pace until six in ten go in, and only then add pace, a little at a time.', 'Count them. A guess is always kinder than the count.'],
    match: () => ['After two missed first serves running, hit the next one at three-quarter pace, and go back to full pace when it lands.', 'A first serve that goes in is worth more than one hit harder.'],
    plan: () => ['After two missed first serves', 'three-quarter pace, at the middle of the box'],
  },
  blunt: {
    why: ['Notice what comes back. A deep return means the serve isn’t moving the returner.', 'A short return and still a lost point means it’s the next ball.'],
    practice: ['Serve, then hit one more ball into the open court, and stop. Ten from each side before playing a point.', 'Serve to three places in turn, out wide, into the body and down the middle.'],
    match: (d) => (d ? ['Tell your partner where the serve is going, so that they can move to the middle as it lands.'] : ['Before walking to the line, choose where the serve goes and where the ball after it goes.']),
    plan: (d) => ['Your first serve', d ? 'say where it’s going, and the partner moves to the middle' : 'plan two shots, the serve and the ball after it'],
  },
  returns: {
    why: ['Have someone count, for one match, the returns that miss. If they are most of the points lost, the first job is only to get the ball back.', 'A first serve has to be blocked. A second serve can be stepped into.'],
    practice: (d) => [`Have someone serve to you for ten minutes, every return ${d ? 'crosscourt and deep' : 'deep and down the middle'}.`, 'Ten returns in a row, starting again after a miss.'],
    match: (d) => ['Block a big first serve back: the pace is already on the ball.', `On a second serve, take a step in and play it ${d ? 'crosscourt, away from the net player' : 'deep down the middle'}.`],
    plan: (d) => ['Returning', d ? 'crosscourt and deep, away from the net player' : 'deep, down the middle, and make them play'],
  },
  chances: {
    why: ['Think of the last few break points that got away. Did the return miss, or was the point lost later?', 'A missed return means playing it safer. A point lost later means being more patient.'],
    practice: ['Play return games that start at 30–40, where one point decides each.'],
    match: () => ['Choose the return while walking into position: deep, with room to spare.', 'Play the point, not the score.'],
    plan: () => ['Break points', 'choose the return while walking into position, and make them play'],
  },
  saves: {
    why: ['Ask whether those serves were hit the way a serve at 15–love is. Most people hurry, or go for more.'],
    practice: ['Play service games that start at 30–40. Save it and the game goes on.'],
    match: () => ['Get the first serve in at three-quarter pace, to the place you trust most.', 'Decide on it before walking to the line.'],
    plan: () => ['Break points against you', 'first serve at three-quarter pace, to the place you trust'],
  },
  close: {
    why: ['Ask whether those points are played differently: a harder serve, a safer return, a winner tried too soon.'],
    practice: ['Play games that all start at deuce.'],
    match: () => ['Use the pattern that won the points before it, and choose it before the point starts.'],
    plan: () => ['Deuce and 30–all', 'your usual pattern, chosen before the point starts'],
  },
};
const USES = {
  returns: (d) => [`Choose to receive after winning the toss.`, `Step in whenever they miss a first serve${d ? ', return crosscourt and deep, and move forward together' : ', and return deep down the middle'}.`],
  holding: () => ['Choose to serve after winning the toss, and play from in front.'],
  first: () => ['It is the serve to have when it’s close: at deuce, take a little pace off and make sure of it.'],
  chances: () => ['Change nothing on a break point. The way you play them works.'],
  close: () => ['There is no hurry in a close game. Make them play one more ball.'],
};
const PLANS = {
  returns: () => ['The toss', 'receive'], holding: () => ['The toss', 'serve'], first: () => ['Deuce and 30–all', 'make sure of the first serve'],
  chances: () => ['Break points', 'change nothing, it works'], close: () => ['Deuce and 30–all', 'no hurry, one more ball'],
};
const list = (of, d) => (typeof of === 'function' ? of(d) : of);

/* ---------- what it is asked ---------- */

const VOICE = (pair) => `- Speak to the player as “you”.${pair ? ' The figures are of a pair, so say “your side” for what both of you did.' : ''}
- Use only the figures you are given, and say each only of what it was given for. Use few of them: what they mean matters more.
- Their serve and yours are two different things. Never mix them up.
- A share is of the points won, unless it says it is of the serves that went in. “Usual” is for players in general, not for this one.
- Nobody saw a stroke. Never say how a point was played, why a serve missed, or how anyone felt.
- Plain British English and short sentences, as a good coach talks. No praise, no list, no heading, no exclamation mark.`;
const upTo = (letter, of) => `${letter}1 ${of.length > 2 ? 'to' : 'or'} ${letter}${of.length}`;
const bullets = (of) => of.map((t) => `- ${t}`).join('\n');

export const PIECES = ['reading', 'opening', 'work', 'steps', 'strength', 'soon', 'plan'];
// the pieces there are for these figures: nothing to work on has no steps, and so on
const wanted = (x, read) => PIECES.filter((p) => p === 'reading' || p === 'opening' || p === 'work' || (p === 'steps' && read.work) || (p === 'strength' && read.strong) || (p === 'soon' && read.soon) || (p === 'plan' && read.rows.length > 1));

// how a coach reads a match, from the figures alone: what to look at first, and what it means
const READS = `- Look first at the breaks of serve: whoever broke more often nearly always won.
- Breaking more than usual means it was won on the return. Holding more than usual means it was won on serve. Losing it while holding as usual means too little came of the return.
- Close to half of all the points means a few of them decided it: look at break points and at deuce.
- Then look at the two serves apart. A first serve that misses, a second serve that misses and a second serve that is attacked are three different things.`;
const chosen = (read) => (read.work ? `You have chosen one thing to work on: ${read.work.title}${read.work.sure ? '' : '. There isn’t enough yet to be sure of it, so say that it may be so'}.` : 'You have found nothing that needs changing.');
const mine = (read) => `Your own reading of it:\n${bullets([read.how, read.why].filter(Boolean))}`;

/* The figures of one thing, a line each: a sentence with two of them in it ("You won four of the 16 points it started, or 25%") was read by a model
   of this size as how often the serve went in. */
const about = (x, work) => {
  const ours = { missed: ['secondIn', 'missed', 'second'], attacked: ['missed', 'second', 'first'], first: ['firstIn', 'first', 'second'], blunt: ['firstIn', 'first', 'second'], returns: ['broke', 'ret', 'their'], chances: ['chances', 'ret', 'broke'], saves: ['faced', 'serve', 'held'], close: ['level', 'all'] }[work.key];
  const lines = ours.map((k) => x.of[k]).filter(Boolean);
  return lines.length ? lines : work.says.slice(0, 1);
};
export function askPiece(piece, x, read, problems = [], before = '') {
  const d = x.f.doubles;
  const pair = x.f.side.sub !== 'you';
  const many = x.f.matches > 1;
  const it = many ? `their last ${x.f.matches} matches` : 'one match';
  const made = {
    reading() {
      const works = x.works.map((w, i) => `W${i + 1}. ${up(w.title)}: ${w.says[0]} ${w.sure ? 'This is far enough from usual to be sure of.' : 'This may still be chance.'}`);
      const strong = x.strong.map((w, i) => `S${i + 1}. ${up(w.title)}: ${w.says}`);
      return {
        rules: `You are an experienced tennis coach. In front of you are a player’s figures from ${it}. Before you write anything to them, work out what the figures mean: how ${many ? 'the matches were' : 'it was'} won or lost, which one thing cost the most, and what already works.

How a coach reads them:
${READS}

Answer in exactly ${[works.length, strong.length].filter((n) => n > 1).length + 3} lines, each a label, a colon and your answer:
FIGURES: the numbers of the three figures that explain it best, such as 3, 5, 6.
HOW: in one or two sentences, how ${many ? 'the matches were' : 'the match was'} won or lost, on whose serve and where.
${works.length > 1 ? `WORK: the one thing to work on, ${upTo('W', works)}.\n` : ''}WHY: in one or two sentences, ${works.length ? `why ${works.length > 1 ? 'that' : x.works[0].title} matters most, from the figures` : 'why nothing here needs changing'}.
${strong.length > 1 ? `KEEP: what already works best, ${upTo('S', strong)}.\n` : ''}
${VOICE(pair)}`,
        content: [`Every figure:\n${x.rows.map((r, i) => `${i + 1}. ${r}`).join('\n')}`, works.length ? `What could be worked on, the one that cost most first:\n${works.join('\n')}` : 'Nothing is far enough from usual to work on.', strong.length ? `What already works:\n${strong.join('\n')}` : null].filter(Boolean).join('\n\n'),
      };
    },
    opening: () => ({
      rules: `You are an experienced tennis coach, writing your notes to a player after ${many ? 'several matches' : 'a match'}. Write their first paragraph: how ${many ? 'the matches were' : 'it was'} won or lost, and what that means. Two to four sentences, 30 to 60 words, with two or three figures in them at most. One paragraph and nothing else.\n\n${VOICE(pair)}\n- Begin with what won it or lost it, from your own reading. What to work on comes after that, in one sentence at most.\n- Say what it means, not yet what to do about it. That is the next part.`,
      content: [`What decided it:\n${bullets(read.key)}`, mine(read), chosen(read)].join('\n\n'),
    }),
    work: () => (read.work ? {
      rules: `You are an experienced tennis coach, writing your notes to a player. Write the paragraph about the one thing they should work on: what the figures show about it, and why it matters more than anything else. Two to five sentences, 35 to 75 words. One paragraph and nothing else.\n\n${VOICE(pair)}\n- Don’t say what to do about it. That is the next part.`,
      content: [chosen(read), `The figures about it:\n${bullets(about(x, read.work))}`, read.work.says.length > 1 ? `What that means:\n${bullets(read.work.says.slice(1))}` : null, mine(read)].filter(Boolean).join('\n\n'),
    } : {
      rules: `You are an experienced tennis coach, writing your notes to a player. Nothing in their figures is far enough from usual to need changing. Write the short paragraph that tells them so, and what the figures show instead. Two or three sentences, 20 to 50 words. One paragraph and nothing else.\n\n${VOICE(pair)}`,
      content: [`What decided it:\n${bullets(read.key)}`, mine(read), `What to tell them:\n- ${read.none}`].join('\n\n'),
    }),
    steps() {
      const k = KNOWS[read.work.key];
      return {
        rules: `You are an experienced tennis coach. Tell the player what to do about ${read.work.title}, in exactly four lines, each a label, a colon and one or two short sentences:
WHY: how to find out why it happens.
PRACTICE: one thing to practise, with how to count it.
MATCH: one thing to do in the next match.
AIM: how they will know it is better: where the figure is now and the next aim, both as you are given them.

- Choose from what coaches advise, below, what fits these figures best, and put it in your own words to this player.
- Add no advice that isn’t there. Say “you”.
- Nobody saw a stroke, so never say why it happened. Say how to find out.
- Plain British English, 15 to 35 words a line. No exclamation mark.`,
        content: [`What the figures show:\n${bullets(read.work.says)}`, `What coaches advise, to find out why:\n${bullets(list(k.why, d))}`, `To practise:\n${bullets(list(k.practice, d))}`, `In a match:\n${bullets(list(k.match, d))}`, `The figure now and the next aim:\n- ${read.work.steps[3][1]}`].join('\n\n'),
      };
    },
    strength: () => ({
      rules: `You are an experienced tennis coach, writing your notes to a player. Write the short paragraph about what already works, ${read.strong.title}: what the figures show, and how to use it more. Two to four sentences, 25 to 55 words. One paragraph and nothing else.\n\n${VOICE(pair)}\n- For how to use it, say only what coaches advise below.`,
      content: [`What the figures show:\n- ${read.strong.says}`, `What coaches advise:\n${bullets(list(USES[read.strong.key], d))}`].join('\n\n'),
    }),
    soon: () => ({
      rules: `You are an experienced tennis coach, writing your notes to a player. Some figures look as if they mean something, but there are too few of them to say. Tell the player so, in one to three short sentences, 15 to 50 words. One paragraph and nothing else.\n\n${VOICE(pair)}\n- Make nothing of them, good or bad, and give no advice.`,
      content: `What it is too soon to say:\n${bullets(sentences(read.soon).map((t) => t.trim()))}`,
    }),
    plan: () => ({
      rules: `You are an experienced tennis coach. Write the player’s plan for their next match, to be read on the way to it: exactly ${read.rows.length} lines. Each line is when, then a colon, then what to do in 3 to 12 words, as an instruction. Keep each “when” as it is given and put what to do in your own words, without adding anything.\n\n- Plain British English. No number, no exclamation mark.`,
      content: `The plan:\n${read.rows.map(([when, what]) => `${when}: ${what}`).join('\n')}`,
    }),
  }[piece]();
  const again = problems.length ? `\n\nYou wrote this:\n${before}\n\nIt can’t be used:\n${bullets(problems)}\n\nWrite it again with that put right.` : '';
  return { rules: made.rules, content: made.content + again };
}

/* The last time of asking: what it is to say is there already, roughly, and how it is said is all it is asked for. null for the reading, which is
   nobody's but its own. */
export function draftOf(piece, x, read) {
  const d = x.f.doubles;
  const rough = {
    opening: () => openingOf(x.f, { won: x.won, tally: x.tally }, read.work),
    work: () => (read.work ? read.work.says.join(' ') : read.none),
    strength: () => `${read.strong.says} ${list(USES[read.strong.key], d)[0]}`,
    soon: () => read.soon,
    steps: () => ['WHY', 'PRACTICE', 'MATCH', 'AIM'].map((k, i) => `${k}: ${read.work.steps[i][1]}`).join('\n'),
  }[piece];
  if (!rough) return null;
  return {
    rules: `You are an experienced tennis coach. Below is a rough draft of one part of your notes to a player. Write it out in your own words, to them, as “you”. Keep every fact, number and piece of advice as it is, and add none.\n\n- Plain British English, about as long as the draft. No exclamation mark.\n- ${piece === 'steps' ? 'Keep the four labels, a line each.' : 'One paragraph and nothing else.'}`,
    content: `The draft:\n${rough()}`,
  };
}

/* ---------- what came back ---------- */

const tidy = (t) => String(t || '').replace(/\r/g, '').replace(/\b(?:one|a) hundred(?: and ([a-z]+(?:-[a-z]+)?))?\b/gi, (m, w) => { const n = w ? numbersIn(w)[0] : 0; return n == null ? m : String(100 + n); }).replace(/[*_#>`“”"]/g, '').replace(/'/g, '’').replace(/(\d) %/g, '$1%').replace(new RegExp(`\\b(${NUMBER}) (?=percent|per cent)`, 'gi'), (m, w) => (/^\d/.test(w) || numbersIn(w)[0] == null ? m : `${numbersIn(w)[0]} `)).replace(/(\d)\s*(?:percent|per cent)\b/gi, '$1%').replace(/(\d)\s*[-—]\s*(?=\d)/g, '$1–').replace(/[ \t\u00a0]+/g, ' ').trim();
const caps = (m, before, c) => `${before}${c.toUpperCase()}`;
/* What has nothing in it goes before the rest is read: "today", a "mostly" nobody knows, rules across the page, and a small model talking about
   what it is about to say ("Okay, here's a revised paragraph for you:", "Right, let's look at this match."). */
const lighter = (t) => t.replace(/^\s*[-–—=]{2,}\s*$/gm, '')
  .replace(/(^|\n|: *)(?:(?:right|okay|ok|alright|so|well|now|sure),? )*(?:let’s|let me|here’s|here is|here are) [^.:!?\n]*[.:!?][ \t]*\n*/gi, '$1')
  .replace(/(^|[.!?:]\s+|\n)let’s (\w)/gi, caps).replace(/\blet’s /gi, '')
  .replace(/\bour (next |new )?(target|aim|goal)\b/gi, 'your $1$2')
  .replace(/(^|[.!?:]\s+|\n)(?:largely|mainly|mostly|primarily),? (\w)/gi, caps).replace(/,? \b(?:largely|mainly|mostly|primarily)\b(?! because)/gi, '')
  .replace(/\b(?:largely|mainly|mostly) (?=thanks to|due to|because|by\b)/gi, '').replace(/,? today\b/gi, '');
const hasShare = (t, v) => [...t.matchAll(/(\d+)%/g)].some((m) => Number(m[1]) === Number(v)); // 4% isn't in 64%
// as it is written here
const BRITISH = [[/\b([Aa])nalyz/g, '$1nalys'], [/\b([Rr])ecogniz/g, '$1ecognis'], [/\b([Cc])enter\b/g, '$1entre'], [/\b([Dd])efense\b/g, '$1efence'], [/\b([Ff])avor/g, '$1avour'], [/\b([Pp])ractic(e|ing|ed)(?= (?:\w+ing|your|the|a|this|it|them|on|with|for|from|by|hitting|second|first)\b)/g, (m, c, e) => `${c}ractis${e}`]];
const british = (t) => BRITISH.reduce((a, [of, to]) => a.replace(of, to), t);
const wordsIn = (t) => t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

// what a figure can be of, so that a number is known to be said of the right one
const TAGS = {
  second: /second[- ]serves?|double faults?|second one|second ball/i,
  first: /first[- ]serves?|first one/i,
  their: /missed (?:the|their) first|(?:their|opponents?’s?) second|first serve (?:went out|missed|didn’t)|began with a second/i,
  theirs: /\breturn|missed the first|(?:their|opponents?’s?) (?:\w+ )?(?:serve|service|second)|\bbroke\b|\bbreaking\b|\bbreaks? of serve|\breceiv/i,
  point: /\bbreak points?\b|\bchances\b/i,
  deuce: /\bdeuce\b|30–all|close (?:games|points)|when it(?:’s| is| was) close/i,
  held: /\bheld\b|\bbreaks of serve\b|\bhold(?:ing|s)?\b|service games?/i,
  own: /\b(?:your|own|side’s) serve\b|\bserving\b|points you served/i,
  all: /\ball (?:the |of the )?points\b|\b(?:of|won) (?:\S+ )?(?:the )?points\b(?! (?:on|behind|off|at|it|when))|\bpoints overall\b|\bmatch(?:es)?\b/i,
};
const tagsOf = (s) => Object.keys(TAGS).filter((k) => TAGS[k].test(s));
const BARRED = [[/\b(?:mostly|mainly|largely)\b(?! because)/i, 'isn’t known: leave that word out'], ...UNSAID.filter(([test]) => !['their', 'stronger', 'ace', 'every ten points'].some((w) => test.test(w))), ...NEVER.filter(([t]) => !t.test('ace')), ...STOCK,
  [/\b(?:seen|played|done|did|managed|as|than) before\b|\bpreviously\b|\bin the past\b|\bas (?:always|ever)\b|\bprevious\b/i, 'says how you were before, which these figures don’t'],
  [/\byour (?:own )?usual\b|\b(?:than|as|what) you usually\b|\byou usually\b/i, 'isn’t known: “usual” is for players in general'],
  [/\b(?:we|we’re|we’ve|we’ll|us|our)\b/i, 'is you and them: write “you”'],
  [/\b(?:handl\w+|cop(?:e|ed|ing) with|under|deal\w* with) (?:the )?pressure\b/i, 'says how they felt, which nobody knows'],
  [/\bI(?:’ve|’ll|’m)?\b/, 'is you speaking of yourself: speak of them'],
  [/\b(?:right|okay|ok|alright|so), (?:let|here)|\blet’s\b|\bhere’s\b/i, 'is talk: begin with what happened'],
  [/\b(volleys?|smash(es)?|lobs?|drop shots?|passing shots?|net cord|baseline|footwork|unforced)\b/i, 'says how a point was played, which nobody recorded'],
  [/\b(?:your|their) (?:toss|swing|grip|pace|spin|movement|feet|arm|shoulder)\b/i, 'says how they play, which nobody saw'],
  [/\b(?:nervous|nerves|tense|(?:felt|got|getting|played|playing|go|went) tight|(?:you|your side)(?: had|’d| would have| was| were)? (?:hoped|expected|anticipated|wanted|liked)(?: for)?|frustrat\w*|confiden\w*|pressure got|mental\w*|(?:your|their|lost|losing|kept|keeping) focus|concentrat\w*|tired\w*)\b/i, 'says how they felt, which nobody knows']];
/* What no figure here could have shown, said of the match itself: where a ball went, and that something has changed. (To
   have somebody count the misses, into the net or long, is a step, and fine in one.) */
const NOBODY = [[/\b(?:in|into|hit(?:ting)?|found|finding) the net\b|\b(?:went|going|sailed|flew|landed|landing) (?:long|wide|short|deep)\b/i, 'says where a ball went, which nobody recorded'],
  [/\b(?:drop|dip|fall|decline|improvement|rise) in (?:your |the )?(?:\w+ )?(?:consisten\w+|form|level|quality|performance|reliab\w+|serve|serving|return\w*)\b|\b(?:has|have) (?:dropped|dipped|fallen|declined|improved|slipped|got worse|got better)\b/i, 'says it has changed, which these figures don’t show']];
const unseen = (text, given) => NOBODY.flatMap(([test, why]) => { const m = text.match(test); return m && !given.toLowerCase().includes(m[0].toLowerCase()) ? [`“${m[0]}” ${why}.`] : []; });
// told what to do, in a part that isn't for it
const TELLS = /\b(you (?:should|need to|must|could try|can try|might want|may want|ought to)|try to|make sure|work on|focus(?:ing)? on|practi[sc]\w+|aim (?:to|for)|remember to|don’t forget|it’s worth)\b/i;

/* So many of so many, in figures or in words: [the words, so many, of so many]. */
const NUMBER = '(?:\\d+|no(?:ne|t one)|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|[a-z]+ty(?:-[a-z]+)?|all|both)';
const OF = new RegExp(`\\b(${NUMBER}) (?:(?:break |of the |of your )?(?:points?|games?|matches|serves) )?(?:out )?of (?:(?:the|your|their|those|its|my|all|side’s|opponents?’s?) ){0,3}(${NUMBER})\\b`, 'gi');
const pairsIn = (t) => [...t.matchAll(OF)].map((m) => { const b = numbersIn(m[2])[0]; const a = /^(?:all|both)$/i.test(m[1]) ? b : /^no/i.test(m[1]) ? 0 : numbersIn(m[1])[0]; return [m[0], a, b]; }).filter(([, a, b]) => a != null && b != null);
/* A share of the points won isn't how often a serve went in, and nobody counted how often one was attacked. */
const WENT = [/\b(?:go(?:es|ing)?|went|get(?:s|ting)?|got) (?:it |them |your \w+ serves? )?in (?:only |just |about |around |at )?(\d+)%/gi, /\bland(?:s|ed|ing)? (?:it |them |in )?(?:only |just |about |around |at )?(\d+)%/gi, /(\d+)% (?:of (?:your |the |them |your side’s )?(?:\w+ serves? |time )?)?(?:went|go|goes|going|landed|lands|landing|are|were) in\b/gi, /\b(?:success|accuracy|in) rate (?:of |is |was |at )?(?:only |just )?(\d+)%/gi,
  /\bserves? (?:\w+ ){0,3}?(?:succe\w+|effective|reliable|accurate) (?:\w+ ){0,2}?(\d+)%/gi, /(\d+)% (?:succe\w+|effective|accurate|reliable)/gi];
// and so many of so many that "went in", where they are the points won
const MANY_IN = new RegExp(`(\\bwon (?:\\w+ ){0,3})?\\b(${NUMBER}) (?:out )?of (?:(?:the|your|those) )?(${NUMBER}) (?:(?!when|once|if|after)\\w+ ){0,3}?(?:(?:going|went|go|landing|landed|land) in|successful)\\b`, 'gi');
const often = (s, given) => [
  ...WENT.flatMap((w) => [...s.matchAll(w)].map((m) => m[1])).filter((n) => !given.some((f) => /that (?:went in|missed)|went in(?:\.|$)|you missed|% went in/i.test(f) && !/\bwon\b/i.test(f) && [`${n}%`, `${100 - n}%`].some((v) => f.includes(v)))).map((n) => `${n}% is the points won, not how often it went in. Write “you won ${n}% of the points when it went in”.`),
  ...[...s.matchAll(MANY_IN)].filter((m) => !m[1] && !given.some((f) => /that (?:went in|missed)/i.test(f) && pairsIn(f).some(([, a, b]) => a === numbersIn(m[2])[0] && b === numbersIn(m[3])[0]))).map((m) => `“${m[0]}”: those are the points won, not how many went in.`),
  .../\battack\w* (?:\w+ ){0,3}\d+%|\d+% [\w ]{0,24}\battack/i.test(s) ? ['Nobody counted how often a serve was attacked: say how many of the points were won.'] : [],
];
/* The other side of a share it was given is so too: 57% won is 43% lost. */
const OTHER = /\b(?:los[et]|losing|lost|missed|miss|missing|dropp?ed|went to|against you|didn’t|weren’t)\b/i;
// one text, held against the lines it was written from
function wrongIn(text, facts, { least, most, tells = false, asks = false }) {
  const problems = [];
  const given = facts.join('\n').replace(/'/g, '’');
  const has = (w) => new RegExp(`(?<!\\p{L})${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'iu').test(given); // as a word of its own: “we” isn't in “went”
  const n = wordsIn(text);
  if (n < least) problems.push(`It is too short: write at least ${least + 5} words.`);
  if (n > most) problems.push(`It is ${n} words: keep to ${most - 10}.`);
  if (!(asks ? /[.…?]$/ : /[.…]$/).test(text)) problems.push('It has to be whole sentences.');
  if (/!/.test(text)) problems.push('No exclamation marks.');
  for (const [test, why] of BARRED) { const m = text.match(test); if (m && !has(m[0])) problems.push(`“${m[0]}” ${why}.`); }
  const air = untrue(text, null);
  if (air && !has(air.said)) problems.push(`“${air.said}” ${air.why}.`);
  const told = !tells && text.match(TELLS);
  if (told && !has(told[0])) problems.push(`“${told[0]}” is advice, and this part has none.`);

  const known = new Set([1, 2, ...facts.flatMap((f) => numbersIn(f.replace(/%/g, ' ')))]);
  const pairs = new Set(facts.flatMap((f) => pairsIn(f).map(([, a, b]) => `${a} ${b}`)));
  const shares = new Set([...given.matchAll(/(\d+)%/g)].map((m) => Number(m[1])));
  let last = [];
  for (const said of sentences(text)) {
    // a share turned round, where it says so, is the one it was given
    const s = OTHER.test(said) ? said.replace(/(\d+)%/g, (m, n) => (!shares.has(Number(n)) && shares.has(100 - n) ? `${100 - n}%` : m)) : said;
    const bad = numbersIn(s.replace(/%/g, ' ')).find((v) => !known.has(v));
    if (bad != null) { problems.push(`${bad} isn’t a number you were given.`); continue; }
    const share = [...s.matchAll(/(\d+)%/g)].map((m) => m[1]).find((v) => !shares.has(Number(v)));
    if (share) problems.push(`${share}% isn’t a share you were given.`);
    const tags = tagsOf(s);
    const about = tags.length ? [...tags, ...(/\b(?:it|them|that)\b/i.test(s) ? last : [])] : last; // “it” is what was spoken of before
    for (const part of s.split(/[,;:]| and | but | while | whereas | though | compared (?:to|with) | against /)) {
      const own = tagsOf(part);
      const what = ['their', 'second', 'first', 'point', 'deuce'].find((k) => own.includes(k));
      if (!what) continue;
      for (const v of new Set([...part.matchAll(/(\d+)%/g)].map((m) => Number(m[1])))) {
        const of = facts.filter((f) => hasShare(f, v));
        if (of.length && !of.some((f) => tagsOf(f).includes(what))) problems.push(`${v}% was given for something else: “${of[0]}”`);
      }
    }
    for (const v of new Set(numbersIn(s.replace(/%/g, ' ')).filter((v) => v > 2))) {
      const of = facts.filter((f) => (hasShare(s, v) ? hasShare(f, v) : numbersIn(f.replace(/%/g, ' ')).includes(v)));
      const theirs = of.map(tagsOf);
      if (of.length && about.length && theirs.every((t) => t.length && !t.some((k) => about.includes(k)))) problems.push(`${v} was given for something else: “${of[0]}”`);
    }
    problems.push(...often(s, facts));
    // how far from usual it is, as it was given
    const usual = s.match(/\b(better|worse) than (?:is )?usual|\b(about|as) usual/i);
    const nums = numbersIn(s.replace(/%/g, ' ')).filter((v) => v > 2);
    const word = usual && (usual[1] || 'about').toLowerCase();
    if (usual && nums.length && !facts.some((f) => f.includes(`${word === 'about' ? 'about usual' : `${word} than usual`}`) && numbersIn(f.replace(/%/g, ' ')).some((v) => nums.includes(v)))) problems.push(`“${usual[0]}” isn’t what you were given of it.`);
    if (/\b(?:about|roughly|around|near(?:ly)?|as) (?:as )?usual\b[^.]*\b(?:problem|issue|concern|weak\w*|worr\w*)/i.test(s)) problems.push('What is about usual is no problem: leave it out.');
    // so many of so many, as they were given
    for (const [words, a, b] of pairsIn(s)) if (!pairs.has(`${a} ${b}`)) problems.push(`“${words}” isn’t what you were given.`);
    if (tags.length) last = tags;
  }
  return problems;
}
const STEPS = ['WHY', 'PRACTICE', 'MATCH', 'AIM'];
const stepsOf = (l) => [['Find out why', l.WHY], ['In practice', l.PRACTICE], ['In the match', l.MATCH], ['How you’ll know', l.AIM]];
const labelled = (written, labels) => { const all = written.replace(new RegExp(`^\\s*(${labels.join('|')})\\s*$`, 'gmi'), '$1:'); const out = {}; for (const m of all.matchAll(new RegExp(`^\\s*(?:\\d[.)]\\s*)?(${labels.join('|')})\\s*:\\s*([\\s\\S]*?)(?=^\\s*(?:\\d[.)]\\s*)?(?:${labels.join('|')})\\s*:|(?![\\s\\S]))`, 'gmi'))) out[m[1].toUpperCase()] = m[2].replace(/\s+/g, ' ').trim(); return out; };
const ABOUT = { missed: /second[- ]serve|double fault/i, attacked: /second[- ]serve/i, first: /first[- ]serve/i, blunt: /first[- ]serve/i, returns: /\breturn|their serve/i, chances: /break point/i, saves: /break point/i, close: /deuce|30–all|close game/i, holding: /\bserv|\bh[eo]ld/i };
/* What one of these is not: a second serve that is attacked went in, and one that misses isn't the same as one that is weak. Told of the wrong one,
   the steps after it would make no sense. */
const NOT = {
  missed: /\b(?:attack\w*|punish\w*|step(?:ping|ped)? in to it)\b/i,
  attacked: /\b(?:isn’t|not|aren’t|rarely|doesn’t) (?:going|landing|getting|go|land|get) in\b|\bmiss(?:es|ing|ed)?\b|\bdouble faults?\b|\b(?:un)?reliab\w*|\b(?:in)?consisten\w*/i,
  first: /\battack\w*/i,
  blunt: /\b(?:isn’t|not|rarely|doesn’t) (?:going|landing|getting|go|land|get) in\b|\bmiss(?:es|ing|ed)?\b/i,
};
const mistaken = (text, work, given) => { const m = work && NOT[work.key] && text.match(NOT[work.key]); return m && !given.toLowerCase().includes(m[0].toLowerCase()) ? [`“${m[0]}” isn’t what the figures show about ${work.title}.`] : []; };
/* A figure it chose as the weak one, called good in the next breath. */
const PRAISE = /\b(?:positive|promising|encouraging|resilien\w*|impressive|good (?:percentage|sign|share|rate|start|number|result)|(?:is|was|are|were) (?:a )?(?:strong|solid|good|healthy))\b/i;
const crossed = (text, { work, strong }) => (work ? sentences(text).filter((t) => PRAISE.test(t) && ABOUT[work.key].test(t) && !(strong && ABOUT[strong.key].test(t)) && !(/missed|attacked/.test(work.key) && /first serve/i.test(t))).slice(0, 1).map((t) => `“${t.match(PRAISE)[0]}” isn’t so: ${work.title} is the one thing to work on.`) : []);
const turned = (text, { won = null }) => { const m = won == null ? text.match(/\b(?:you|your side) h[eo]ld(?:ing)?\b[^.,;]{0,24}\b(?:their|opponents?’s?) serve/i) : text.match(won ? /\byou(?:r side)? lost (?:the match|it\b)|\b(?:but|and|yet) lost (?:the match|it)\b|\bthe match was lost\b|\bin defeat\b/i : /\byou(?:r side)? won (?:the match|it\b)|\b(?:but|and|yet) won (?:the match|it)\b|\bthe match was won\b|\byour (?:win|victory)\b/i) || text.match(/\b(?:you|your side) h[eo]ld(?:ing)?\b[^.,;]{0,24}\b(?:their|opponents?’s?) serve/i); return m ? [`“${m[0]}” is the wrong way round.`] : []; };

/* On whose serve it was won or lost is worked out: whichever of the two was further from what players usually win there, by enough to tell. A small
   model writes "on your serve" of any match that was won. */
const WHERE = /\b(won|lost) (?:the match(?:es)?|it|this(?: match)?|them)\b[^.;]{0,24}?\bon (?:your (?:own |side’s )?|the )?(serve|returns?)\b/gi;
const sided = (text, { serve, ret }) => {
  if (!serve || !ret || serve.of < 12 || ret.of < 12) return [];
  const by = (serve.won / serve.of - 0.58) - (ret.won / ret.of - 0.42); // above 0: the serve did better
  return [...text.matchAll(WHERE)].flatMap(([words, how, where]) => {
    const won = /^won/i.test(how);
    const said = /^serve/i.test(where);
    return (won === said ? by < -0.04 : by > 0.04) ? [`“${words}” isn’t so: it was ${how.toLowerCase()} ${said ? 'on the return, not on serve' : 'on serve, not on the return'}. Of the points on your serve ${pc(serve)}% were won, where 58% is usual, and of those on theirs ${pc(ret)}%, where 42% is.`] : [];
  });
};

/* → { said: what it is, as it is to be used, problems }. */
export function readPiece(piece, text, x, read, from = []) {
  const all = british(lighter(tidy(text)));
  const one = all.replace(/^\s*(?:FIGURES|HOW|WORK|WHY|KEEP|OPENING|NOTES?)\s*:\s*/i, '').replace(/\s+/g, ' ').trim();
  // what it was given for this piece, and every figure there is: what is so of the match can be said anywhere
  const facts = [...from, ...(piece === 'reading' ? [] : x.rows), ...askPiece(piece, x, read).content.split('\n').map((l) => l.replace(/^(?:- |\d+\. |[WS]\d\. )/, '').trim()).filter((l) => l && !/:$/.test(l))];
  const view = { won: x.won };
  const recited = [];
  const about = (t, key) => (ABOUT[key].test(t) ? [] : ['It has to be about what you chose.']);
  if (piece === 'reading') {
    const l = labelled(all, ['FIGURES', 'HOW', 'WORK', 'WHY', 'KEEP']);
    const problems = [];
    // the figures, and how it was won straight after them on the same line
    if (!l.HOW) { const on = all.split('\n').map((x) => x.match(/^\s*(?:\d[.)]\s*)?(?:figures:\s*)?(?:\d+(?:,| and|\b)\s*){2,}[:.]\s*(.{20,})$/i)).find(Boolean); if (on) l.HOW = on[1]; }
    if (!l.HOW) problems.push('HOW is missing.');
    if (!l.WHY) problems.push('WHY is missing.');
    // the one it numbered, or named; with one alone there is no choice to get wrong
    const { works } = x;
    const work = works.length < 2 ? works[0] || null : works[Number((String(l.WORK || '').match(/\d/) || [])[0]) - 1] || works.find((w) => String(l.WORK || '').toLowerCase().includes(w.title.replace(/^your /, ''))) || null;
    if (works.length && !work) problems.push(`WORK has to be one of W1 to W${x.works.length}.`);
    const fits = beside(x.strong, work);
    const strong = fits.length ? fits.find((w) => w === x.strong[Number((String(l.KEEP || '').match(/\d/) || [])[0]) - 1]) || fits[0] : null;
    /* It is read by nobody but the model itself, which writes all the rest from it: a sentence the figures don't bear out is left out of it, and
       it is asked again only where nothing is left. */
    const so = {};
    const unsaid = []; // why it chose what it did: asked for again, but the rest can be written without it
    for (const k of ['HOW', 'WHY']) {
      const from = k === 'WHY' && work ? [...work.says, ...x.rows.filter((r) => ABOUT[work.key].test(r) && TAGS.theirs.test(r) === (work.key === 'returns'))] : facts;
      const all = sentences(l[k] || '').map((t) => t.trim()).filter(Boolean).map((t) => [t, [...wrongIn(t, from, { least: 3, most: 60, tells: true }), ...turned(t, view), ...sided(t, x.f), ...unseen(t, from.join(' ')), ...(k === 'WHY' ? mistaken(t, work, from.join(' ')) : [])]]);
      so[k] = all.filter(([, wrong]) => !wrong.length).map(([t]) => t).join(' ');
      if (l[k] && !so[k]) (k === 'WHY' ? unsaid : problems).push(...all.flatMap(([, wrong]) => wrong));
    }
    const soon = soonIn(x.f, x.stats, work);
    const rows = [];
    const put = (row) => { if (row && !rows.some(([when]) => when === row[0])) rows.push(row); };
    if (strong) put(PLANS[strong.key](x.f.doubles));
    if (work) put(KNOWS[work.key].plan(x.f.doubles));
    if (strong && strong.key === 'returns') put(['Their second serve', x.f.doubles ? 'step in, crosscourt and deep, then forward together' : 'step in, deep down the middle']);
    if (x.again) put(x.f.doubles ? ['The same pair again', 'change something early, with the partner crossing at the net'] : ['The same opponent again', 'change something early, where you serve or where you stand']);
    // the figures it went by, and who won with them
    const picked = [...new Set((String(l.FIGURES || '').match(/\d+/g) || []).map(Number))].filter((n) => n >= 1 && n <= x.rows.length).slice(0, 4).map((n) => x.rows[n - 1]);
    // left out, as a small model often does, they are those of what it chose: what it read into them is what matters
    if (!picked.length) picked.push(...(work ? x.rows.filter((r) => ABOUT[work.key].test(r) && TAGS.theirs.test(r) === (work.key === 'returns')) : x.rows).slice(0, 3));
    const first = /\b(?:won|lost) (?:the match|\d+ of \d+ matches)/.test(x.rows[0]) ? [x.rows[0]] : [];
    return { said: { key: [...new Set([...first, ...picked])], how: so.HOW, why: so.WHY, work, strong, soon, rows, none: x.none }, problems: [...problems, ...unsaid], fair: !problems.length };
  }
  if (piece === 'steps') {
    const l = labelled(all, ['WHY', 'PRACTICE', 'MATCH', 'AIM']);
    const aim = read.work.steps[3][1];
    const goal = (aim.match(/Aim for (?:under )?(\d+%|half|four in ten|one in ten)/) || [])[1];
    // how many to practise is a coach's to say: a count in a drill is nobody's figure
    const drill = [...facts, (String(l.PRACTICE || '').match(/\b\d+\b(?!%)/g) || []).join(', '), (String(l.PRACTICE || '').match(/\b(?:four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty)\b/gi) || []).join(', ')].filter(Boolean);
    // the aim as it is said: of what it is, and as so many in ten
    const aimed = [...facts, `${up(read.work.title)}: ${aim}`, ...{ half: ['5 of 10.'], 'four in ten': ['4 of 10.'], 'one in ten': ['1 of 10.'] }[goal] || []];
    const wrong = (k, t) => wrongIn(t, k === 'PRACTICE' ? drill : k === 'AIM' ? aimed : facts, { least: 7, most: 55, tells: true, asks: true }).filter((p) => !/^“accura/.test(p) && !(k === 'PRACTICE' && /^“[^”]* of [^”]*”(?:: those are the points won| isn’t what you were given)/.test(p)));
    const same = { half: /\bhalf\b|50%/i, 'four in ten': /four in ten|40%/i, 'one in ten': /one in ten|10%/i }[goal] || (goal ? new RegExp(goal) : /./);
    const amiss = (k, t) => [...wrong(k, t), ...(k === 'AIM' && !same.test(t) ? [`AIM has to have the next aim in it: “${aim}”`] : [])];
    const problems = [];
    // each of the four stands by itself, whole or without the sentence at fault, so that one slip in one doesn't lose the other three
    const parts = {};
    for (const k of STEPS) {
      if (!l[k]) { problems.push(`${k} is missing.`); continue; }
      const all = amiss(k, l[k]);
      parts[k] = all.length ? without(l[k], (t) => !amiss(k, t).length, 1) : l[k];
      problems.push(...all.map((p) => (/^AIM/.test(p) ? p : `In ${k}, ${p}`)));
    }
    return { said: stepsOf(l), problems, parts };
  }
  if (piece === 'plan') {
    const rows = all.split('\n').map((l) => l.replace(/^\s*(?:[-•]|\d+[.)])\s*/, '').split(/:\s*/)).filter((l) => l.length > 1 && l[1]).map(([when, ...what]) => [when.trim(), up(what.join(': ').trim()).replace(/([^.…])$/, '$1.')]);
    const problems = [];
    const said = read.rows.map(([when]) => [when, (rows.find(([w]) => w.toLowerCase() === when.toLowerCase()) || [])[1]]);
    for (const [when, what] of said) {
      if (!what) { problems.push(`The line for “${when}” is missing.`); continue; }
      if (wordsIn(what) > 18) problems.push(`The line for “${when}” is too long: 12 words at most.`);
      for (const [test, why] of BARRED) { const m = what.match(test); if (m && !facts.join(' ').toLowerCase().includes(m[0].toLowerCase())) problems.push(`“${m[0]}” ${why}.`); }
      if (/!/.test(what)) problems.push('No exclamation marks.');
    }
    return { said, problems };
  }
  if (['opening', 'work'].includes(piece)) {
    const many = (one.match(/\d+%|\b\w+ (?:out )?of (?:the |your |those |their )?(?:\d+|[a-z]+teen|[a-z]+ty|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi) || []).length;
    if (many > 5) recited.push('It is a list of figures. Keep the two or three that matter most, and say what they mean.');
  }
  const room = { opening: [20, 95], work: read.work ? [25, 95] : [12, 65], strength: [15, 70], soon: [10, 65] }[piece];
  const problems = [...recited, ...wrongIn(one, facts, { least: from.length ? Math.min(room[0], Math.round(wordsIn(from[0]) * 0.6)) : room[0], most: room[1], tells: piece !== 'soon' }), ...turned(one, view), ...sided(one, x.f), ...unseen(one, facts.join(' ')), ...(/opening|work/.test(piece) ? crossed(one, read) : [])];
  // a second serve that goes in and is attacked isn't one that can't be relied on
  if (piece === 'opening' && read.work && read.work.key === 'attacked') { const m = one.match(/\bsecond serve\b[^.]{0,80}?\b((?:un)?reliab\w*|(?:in)?consisten\w*)|\b((?:un)?reliab\w*|(?:in)?consisten\w*)\b[^.]{0,40}\bsecond serve/i); if (m) problems.push(`“${m[1] || m[2]}” isn’t what the figures show about ${read.work.title}: it goes in.`); }
  if (/^\s*[-•]/m.test(all)) problems.push('Write one paragraph, with no list.');
  if (piece !== 'soon' && !/\byou(?:r|’re|’ve)?\b/i.test(one)) problems.push('Write it to the player, as “you”.');
  if (piece === 'work' && read.work) problems.push(...about(one, read.work.key), ...mistaken(one, read.work, read.work.says.join(' ')));
  if (piece === 'strength') problems.push(...about(one, read.strong.key));
  return { said: one, problems };
}

/* ---------- all of it ---------- */

export const readingOf = (view) => { const x = evidenceOf(view); const own = x && coachOf(view); return x && { ...x, stats: view.stats, won: x.f.matches > 1 ? null : view.won, tally: view.tally || { won: 0, played: 0 }, again: !!view.again, none: own.none || 'Nothing here needs changing.' }; };

export async function coachedBy(view, { ask, step = () => {}, until = () => true, tell = () => {} }) {
  const x = readingOf(view);
  if (!x) return null;
  let by = null;
  const write = async (piece, read) => {
    let problems = [];
    let before = '';
    let fair = null; // what was right in one that wasn't all right (mend.js)
    const parts = {}; // of the steps, each as it was first right
    for (let n = 0; n < TRIES && until(); n++) {
      // twice from the figures; and where nothing of either stands, from a coach's rough draft of it, to be put in its own words
      const draft = n === TRIES - 1 ? draftOf(piece, x, read) : null;
      const got = await ask(draft || askPiece(piece, x, read, problems, before));
      if (!got || !got.text) { tell({ piece, by: got && got.by, took: got && got.took, why: got && (got.why || got.state) }); return fair; }
      by = by || got.by;
      const from = draft ? [draft.content] : [];
      const one = readPiece(piece, got.text, x, read, from);
      tell({ piece, by: got.by, took: got.took, text: got.text, problems: one.problems });
      if (!one.problems.length) return one.said;
      if (one.parts) { for (const k of STEPS) parts[k] = parts[k] || one.parts[k]; if (STEPS.every((k) => parts[k])) return stepsOf(parts); }
      problems = [...new Set(one.problems)].slice(0, 5);
      before = tidy(got.text);
      if (!fair && one.fair) fair = one.said;
      if (!fair && typeof one.said === 'string') fair = without(one.said, (t) => !readPiece(piece, t, x, read, from).problems.length);
      if (fair && n) return fair; // asked twice, and the rest of it stands: whoever is waiting for the report needn't wait for a third
    }
    return fair;
  };
  step(0, PIECES.length);
  const read = await write('reading', {});
  if (!read) return null;
  const pieces = wanted(x, read).filter((p) => p !== 'reading');
  const said = {};
  for (let i = 0; i < pieces.length; i++) {
    step(i + 1, pieces.length + 1);
    const one = await write(pieces[i], read);
    // what the notes can't be without; what it is too soon to say can be left unsaid, and the plan is in the steps
    if (!one && !['soon', 'plan'].includes(pieces[i])) return null;
    said[pieces[i]] = one;
  }
  const { work, strong } = read;
  return {
    by: by || 'here',
    notes: {
      apple: by || 'here', opening: said.opening,
      work: work ? { key: work.key, sure: work.sure, title: work.title, chart: work.chart, says: [said.work], steps: said.steps, yet: null } : null,
      none: work ? null : said.work,
      strength: strong ? { key: strong.key, title: strong.title, says: said.strength, then: null } : null,
      soon: said.soon || null, plan: said.plan || [],
    },
  };
}
