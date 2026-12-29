/* A request that is waited for. iPhone lets one go after a minute with nothing heard, and only XMLHttpRequest can be told to wait
   longer, which a song needs: nothing of it comes before it is whole. wait: how long to go without hearing anything, most: how
   long in all.
     → { status, data: the bytes of what came back }; rejects where nothing came back, or not all of it */
export const patiently = (url, headers, body, { wait = 240000, most = 480000 } = {}) => new Promise((ok, no) => {
  const req = new XMLHttpRequest();
  const over = setTimeout(() => { req.abort(); no(new Error('it took too long')); }, most);
  req.open('POST', url);
  req.responseType = 'arraybuffer';
  req.timeout = wait;
  for (const [name, value] of Object.entries(headers)) req.setRequestHeader(name, value);
  req.onload = () => { clearTimeout(over); ok({ status: req.status, data: new Uint8Array(req.response || new ArrayBuffer(0)) }); };
  req.onerror = () => { clearTimeout(over); no(new Error('nothing came back')); };
  req.ontimeout = req.onerror;
  req.send(body);
});
