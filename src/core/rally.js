/* A rally, as the space a report or a reel is being made in shows it (ui/making.js): a ball struck from one side, over the net, down
   on the other and up again to be struck back. One stroke is a fall under one gravity at one speed across, in two parts: from where
   it is struck to where it lands, and from there up to where it is met. It loses about a third of its speed where it lands, as a
   ball does. Sizes are in points. */
export const REACH = 70; // either side of the net, where it is struck
export const STRIKE = 17; // how high it is struck
export const TOP = 45; // how high it gets
export const LANDS = 42; // past the net, where it comes down
export const NET = 15;
export const STROKE = 1150; // milliseconds

const lean = Math.sqrt(TOP / (TOP - STRIKE));
const highest = (LANDS - lean * REACH) / (1 + lean); // where it is highest, before the net
const fall = -TOP / (LANDS - highest) ** 2;
const after = (REACH ** 2 - LANDS ** 2 - STRIKE / fall) / (2 * (REACH - LANDS)); // where it would be highest again, were it left
const rise = -fall * (LANDS - after) ** 2;
// How high the ball is at a place along a stroke from left to right, -REACH to REACH.
export const heightAt = (x) => Math.max(0, x <= LANDS ? TOP + fall * (x - highest) ** 2 : rise + fall * (x - after) ** 2);

/* The two strokes of a rally as one run from 0 to 2, there and back: [{ t, x, h }], each moment's place across and height, where
   it lands among them. It ends where it began, so it is run over and over. */
const STEPS = 30;
const landing = (LANDS + REACH) / (2 * REACH);
const through = [...new Set([...Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS), landing])].sort((a, b) => a - b);
export const RUN = [...through.map((t) => ({ t, x: -REACH + 2 * REACH * t })), ...through.slice(1).map((t) => ({ t: 1 + t, x: REACH - 2 * REACH * t }))]
  .map(({ t, x }) => ({ t, x, h: heightAt(t <= 1 ? x : -x) }));
