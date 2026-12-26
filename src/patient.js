/* A request that is waited for. iPhone lets one go after a minute with nothing heard, and only XMLHttpRequest can be told to wait
   longer, which a story or a song needs: nothing of either comes before it is whole. bytes: whether what comes back is a file.
     → { status, text } or { status, data: its bytes }; rejects where nothing came back */
export const patiently = (url, headers, body, { bytes = false, wait = 240000 } = {}) => new Promise((ok, no) => {
  const req = new XMLHttpRequest();
  req.open('POST', url);
  if (bytes) req.responseType = 'arraybuffer';
  req.timeout = wait;
  for (const [name, value] of Object.entries(headers)) req.setRequestHeader(name, value);
  req.onload = () => ok(bytes ? { status: req.status, data: new Uint8Array(req.response || new ArrayBuffer(0)) } : { status: req.status, text: req.responseText || '' });
  req.onerror = () => no(new Error('nothing came back'));
  req.ontimeout = req.onerror;
  req.send(body);
});
