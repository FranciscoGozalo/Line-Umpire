// The same in a browser, for the previews (tools/preview.mjs).
export const pasted = () => navigator.clipboard.readText().catch(() => '');
export function copy(text) { navigator.clipboard.writeText(text).catch(() => {}); return true; }
