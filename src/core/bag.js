/* The tennis bag the patches are sewn on (core/achievements.js), as it is shown and shared. What is on it is said here; studio/bag.js draws it.

     bagOf(patches, look)                the whole of it, for Achievements
     sewingOf(patch, patches, look)      near one patch, which is sewn on while one watches, the others round it there already
     sharedOf(patch, { on, line, day, look, shape })  one patch as a picture to share: a story or a post, close on it where it is sewn with the
                                         others (on) grey, its name, what it is for and the match (line, or null), or the patch alone as a sticker
     wholeOf(patches, { won, day, look, shape })  all of them on the bag as a story or a post, so many of the twelve won
     filmOf(content)                     either as a film for a story, with a ball (studio/ball.js)
     heardIn(film, { ball, calls })      what is heard over that film, for studio/film.js: its bounces, and the umpire's call (calls: null for none)
     saidOf(content)                     either, in words
     giftOf(patch, taps)                 the patch that is given, by itself and only in its colours, tapped so many times (studio/gift.js)
     tallOf(content)                     how tall it is beside its width
   patches: those on it. Every one of them answers { of: 'bag', picture: true, scene, view, on: [{ id, at }], … }. Places and views are in the
   photograph's points, 768 across and 1,344 down. */
import { TO_WIN } from './achievements.js';
import { hueOf } from './looks.js';
import { shapeOf } from './picture.js';
import { NAME } from './brand.js';

export const PHOTO = { w: 768, h: 1344 };
export const ROOM = { x: 10, y: 515, w: 752, h: 560 };
const NEAR = { w: 320, h: 314 };
const within = (v, least, most) => Math.min(Math.max(v, least), most);
export const nearTo = ([x, y]) => ({ x: within(x - NEAR.w / 2, 14, 754 - NEAR.w), y: within(y - NEAR.h / 2, 610, 1030 - NEAR.h), ...NEAR });
const places = (patches) => patches.map(({ id, at }) => ({ id, at }));

const bag = (scene, view, more) => ({ of: 'bag', picture: true, scene, view, ...more });
export const bagOf = (patches, look) => bag('room', ROOM, { on: places(patches), look });
export const sewingOf = (patch, patches, look) => bag('near', nearTo(patch.at), { on: places(patches.filter((p) => p.id !== patch.id)), sew: { id: patch.id, at: patch.at }, look });
export const giftOf = ({ id }, taps) => ({ of: 'patch', id, taps });
export const tallOf = ({ view, tall }) => (tall ? tall / 1080 : view.h / view.w);
/* While the photograph gets ready there is the same one, small and soft (src/studio/soft.js, src/ui/bag.js): which of them is in a look's colour, and where the
   whole of it lies behind a view, in parts of the view's own size. */
export const softOf = (look) => (look.id === 'any' ? String((Math.round(hueOf(look.accent) / 30) * 30) % 360) : look.id);
export function behind(content) {
  const { view } = content;
  const h = view.w * tallOf(content);
  return { left: -view.x / view.w, top: -view.y / h, width: PHOTO.w / view.w, height: PHOTO.h / h };
}

/* Close on one patch where it really is, and any others in the picture grey (Francisco, 1 January 2027: "their location on the bag should be their real
   one, no?", "zoom into the patch and if others are on screen grey them out"): how much of the photograph is across, and how far down the patch is. */
const CLOSE = { story: [228, 0.59], post: [228, 0.35] };
export function sharedOf(patch, { on = [], line, day, look, shape = 'story' }) {
  const { id, tall } = shapeOf(shape);
  const shown = { id: patch.id, at: patch.at };
  const words = { name: patch.name, means: patch.means, line, foot: `${NAME} · ${day}`, look };
  if (!CLOSE[id]) return bag(id, null, { on: [shown], tall: 1080, ...words });
  const [w, down] = CLOSE[id];
  const h = (w * tall) / 1080;
  const view = { x: within(patch.at[0] - w / 2, 0, PHOTO.w - w), y: within(patch.at[1] - h * down, 0, PHOTO.h - h), w };
  return bag(id, view, { on: places(on.filter((p) => p.id !== patch.id)), shown, tall, ...words });
}
/* The whole bag. What is under its name is true of what is on it ("A but a more lighthearted line under it", then "I like the best of my tennis and
   the bits we dont talk about"); the spaces that don't break keep the second half of it together. */
const WHOLE = { story: { x: 6, y: 0, w: 756 }, post: { x: 6, y: 372, w: 756 } };
export const BAG = 'My Tennis Bag';
const lineOf = (patches, won) => (!won ? 'The best of my tennis is still to come' : patches.some((p) => p.low) ? 'The best of my tennis, and\u00a0the\u00a0bits we don’t talk about' : 'The best of my tennis. The rest stays on court.');
export function wholeOf(patches, { won, day, look, shape = 'story' }) {
  const { id, tall } = shapeOf(WHOLE[shape] ? shape : 'story');
  const line = !won ? `All ${TO_WIN} still to win` : won === TO_WIN ? `All ${TO_WIN} won` : `${won} of ${TO_WIN} won`;
  return bag(id, WHOLE[id], { on: places(patches), whole: true, tall, name: BAG, means: lineOf(patches, won), line, foot: `${NAME} · ${day}`, look });
}
/* A story can be a film too (Francisco, 1 January 2027: "could it be a video with a tennis ball bouncing and rolling of screen or staying besides the bag?"):
   the ball comes to rest beside the whole bag; past one patch it goes on, and the film then ends close on it, so it starts on the whole bag. */
export const FILM = 5000;
export const filmOf = (content) => ({ ...content, picture: false, ms: FILM, film: content.whole ? 'stay' : 'past', ...(content.whole ? null : { view: WHOLE.story, close: content.view }) });
const ended = (words) => (words ? ` ${words.replace(/\u00a0/g, ' ').replace(/\.$/, '')}.` : '');
/* The ball's bounces, and one call from the umpire once it has gone or is at rest (Francisco, 2 January 2027: "Should these be narrated?"): five seconds are
   too few for a story, and the words are there to read, so it is the patch's name, as its words come, or "New balls, please." over the whole bag.
   Where there is music too, the last chord of the app's own track lands as the words come, and the umpire speaks over the end of it: nothing gives way. */
const CALLED = { stay: 2.95, past: 2.65 };
export const heardIn = ({ film, ms, shown }, { ball, calls }) => [
  { at: 0, ms, data: [ball[film]], beside: true },
  ...(calls ? [{ at: CALLED[film], ms: ms - CALLED[film] * 1000, data: [calls[shown ? shown.id : 'bag']], beside: true }] : []),
];
const BALL = { stay: ' A tennis ball bounces in and comes to rest beside the bag.', past: ' A tennis ball bounces past.' };
export const saidOf = ({ scene, whole, on, name, means, line, film }) => (scene === 'sticker' ? `The ${name} patch.` : whole ? `A tennis bag with ${on.length === 1 ? 'one patch' : `${on.length} patches`} on it.${ended(means)}${ended(line)}` : `The ${name} patch on a tennis bag.${ended(means)}${ended(line)}`) + (BALL[film] || '');
