import { answer } from '../../server/api.js';

export default (request) => answer(request);
// a match followed is asked for every few seconds, by as many as share a club's Wi-Fi
export const config = { path: '/api/*', rateLimit: { windowLimit: 300, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
