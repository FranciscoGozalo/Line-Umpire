/* A stand-in for Claude, for a simulator, a browser and the tests: it answers a story's request as the Messages API does, a piece at
   a time, so that what is shown while one is written can be seen without a key or any money.

     node tools/pretend-claude.mjs [--port 8099] [--think 6]     think: seconds of thinking, a sign of life in each

   Then open the app with writer=http://localhost:8099 among what it is asked to show (src/preview.js). Its first answer has a number
   in it that isn't from the match, so that the second is seen too. */
import { createServer } from 'node:http';

const LINES = {
  meet: 'This one has a scoreline that isn’t quite true.', sets: 'Look at the sets, and you’d think you knew it.', flow: 'But look at who was ahead, and when.', numbers: 'And see how little there was in it.',
  serve: 'On serve, one of them had the better of it.', players: 'One of the four was hard to get past.', pressure: 'It was in the tight games that it went.', runs: 'Every time, somebody ran away with it for a while.',
  body: 'This is what that cost.', longest: 'One game just wouldn’t end.', turn: 'Then it came down to a single point.', turned: 'And that was that.', last: 'After it, there was only this left.', after: 'So much for the scoreline.',
};
export const eventsOf = (slots, { wrong = false, stop = 'end_turn', think = 1 } = {}) => {
  const lines = slots.map((slot, i) => ({ slot, line: wrong && i === 1 ? 'Nine hundred minutes of it.' : LINES[slot], tone: 'plain' }));
  const said = JSON.stringify({ story: 'It looks one-sided and it wasn’t.', title: 'Not Quite True', plan: slots.map((slot) => ({ slot, adds: 'It follows.' })), lines });
  const pieces = said.match(/[\s\S]{1,16}/g);
  return [
    { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', content: [] } },
    { type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } },
    ...Array.from({ length: think }, () => ({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '' } })),
    { type: 'content_block_stop', index: 0 },
    { type: 'content_block_start', index: 1, content_block: { type: 'text', text: '' } },
    ...pieces.map((text) => ({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text } })),
    { type: 'content_block_stop', index: 1 },
    { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 400 } },
    { type: 'message_stop' },
  ];
};
export const written = (e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (name, or) => { const i = process.argv.indexOf(name); return i >= 0 ? Number(process.argv[i + 1]) : or; };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let asked = 0;
  createServer(async (req, res) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors).end(); return; }
    let body = '';
    for await (const piece of req) body += piece;
    const slots = JSON.parse(body).output_config.format.schema.properties.lines.items.properties.slot.enum;
    asked++;
    console.log(`asked ${asked}: ${slots.join(' ')}`);
    await wait(1500);
    res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
    for (const e of eventsOf(slots, { wrong: asked % 2 === 1, think: arg('--think', 6) })) {
      res.write(written(e));
      await wait(e.delta && e.delta.type === 'thinking_delta' ? 1000 : e.delta && e.delta.type === 'text_delta' ? 90 : 0);
    }
    res.end();
    console.log(`answered ${asked}`);
  }).listen(arg('--port', 8099));
}
