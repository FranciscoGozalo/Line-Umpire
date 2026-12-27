/* The browser's own passkey sheet. Each answers what the server checks, or null where it was closed. */
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const words = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const offered = () => typeof window.PublicKeyCredential === 'function' && !!navigator.credentials;

async function sheet(ask) {
  try { return await ask(); } catch (e) {
    if (e.name === 'NotAllowedError' || e.name === 'AbortError') return null;
    throw e;
  }
}
const sent = (c, response) => ({ id: c.id, rawId: words(c.rawId), type: c.type, clientExtensionResults: {}, response });

export async function make(options) {
  const c = await sheet(() => navigator.credentials.create({ publicKey: { ...options, challenge: bytes(options.challenge), user: { ...options.user, id: bytes(options.user.id) }, excludeCredentials: [] } }));
  return c && sent(c, { clientDataJSON: words(c.response.clientDataJSON), attestationObject: words(c.response.attestationObject) });
}
export async function use(options) {
  const c = await sheet(() => navigator.credentials.get({ publicKey: { ...options, challenge: bytes(options.challenge), allowCredentials: [] } }));
  return c && sent(c, { clientDataJSON: words(c.response.clientDataJSON), authenticatorData: words(c.response.authenticatorData), signature: words(c.response.signature), userHandle: null });
}
