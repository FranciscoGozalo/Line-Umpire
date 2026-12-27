// A sentence recorded for the players in a browser: kept until the page is closed (modules/umpire/index.web.js).
import { keepLine } from '../modules/umpire';

export const keepBytes = (id, data) => keepLine(id, URL.createObjectURL(new Blob([data], { type: 'audio/wav' })));
