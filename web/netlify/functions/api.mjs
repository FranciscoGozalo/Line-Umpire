import { answer } from '../../server/api.js';

export default (request) => answer(request);
export const config = { path: '/api/*', rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
