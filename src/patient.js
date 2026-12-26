/* A request that is waited for. iPhone lets one go after a minute with nothing heard, and only XMLHttpRequest can be told to wait
   longer, which a song needs: nothing of it comes before it is whole. A story comes as it is written: onOpen(status) is told as
   soon as there is an answer, onText with all of it so far whenever there is more, and `wait` is how long to go without hearing
   anything, `most` how long in all. bytes: whether what comes back is a file.
     → { status, text } or { status, data: its bytes }; rejects where nothing came back, or not all of it */
export const patiently = (url, headers, body, { bytes = false, wait = 240000, most = 480000, onOpen, onText } = {}) => new Promise((ok, no) => {
  const req = new XMLHttpRequest();
  let opened = false;
  const open = () => { if (!opened && onOpen && req.status) { opened = true; onOpen(req.status); } };
  const over = setTimeout(() => { req.abort(); no(new Error('it took too long')); }, most);
  req.open('POST', url);
  if (bytes) req.responseType = 'arraybuffer';
  req.timeout = wait;
  for (const [name, value] of Object.entries(headers)) req.setRequestHeader(name, value);
  if (onOpen) req.onreadystatechange = () => { if (req.readyState >= 2 && req.readyState < 4) open(); };
  // set before it is sent: iPhone hands over what has come so far only to a request that listens for it
  if (onText) req.onprogress = () => { open(); onText(req.responseText || ''); };
  req.onload = () => {
    clearTimeout(over);
    open();
    ok(bytes ? { status: req.status, data: new Uint8Array(req.response || new ArrayBuffer(0)) } : { status: req.status, text: req.responseText || '' });
  };
  req.onerror = () => { clearTimeout(over); no(new Error('nothing came back')); };
  req.ontimeout = req.onerror;
  req.send(body);
});
