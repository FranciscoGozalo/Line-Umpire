// A name's recording in a browser: kept until the page is closed (modules/umpire/index.web.js).
import { keepName } from '../modules/umpire';

export const keepBytes = (id, data) => keepName(id, URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' })));
