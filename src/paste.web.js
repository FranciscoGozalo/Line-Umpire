/* The browser preview's clipboard (src/paste.js is the iPhone's). */
export async function pasted() {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText();
  } catch (e) {
    // not allowed here
  }
  return '';
}
