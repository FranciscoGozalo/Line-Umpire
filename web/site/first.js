/* The first page's own script. Hear a Call plays five of the umpire's built-in calls from a recording kept with the site, each one's
   words lit as it's said. And once the app is on sale, the bar offers Get the App from when the opening's badge has left the screen
   until the closing one is on it: the site's own button, never Apple's badge, and never on screen with one. */
const $ = (id) => document.getElementById(id);

const hear = $('hear');
if (hear) {
  const label = hear.querySelector('.hear-label');
  const lines = [...document.querySelectorAll('#hear-words span')];
  const trouble = $('hear-trouble');
  let audio = null;
  let frame = 0;
  const light = () => {
    let now = null;
    for (const l of lines) if (audio.currentTime >= Number(l.dataset.at)) now = l;
    for (const l of lines) l.classList.toggle('now', l === now);
    frame = requestAnimationFrame(light);
  };
  const rest = () => {
    cancelAnimationFrame(frame);
    hear.classList.remove('playing');
    label.textContent = 'Hear a Call';
    for (const l of lines) l.classList.remove('now');
  };
  hear.hidden = false;
  hear.addEventListener('click', async () => {
    trouble.textContent = '';
    if (audio && !audio.paused) { audio.pause(); rest(); return; }
    if (!audio) {
      audio = new Audio('/site/hear-a-call.mp3');
      audio.addEventListener('ended', rest);
    }
    try {
      audio.currentTime = 0;
      await audio.play();
      hear.classList.add('playing');
      label.textContent = 'Stop';
      light();
    } catch {
      rest();
      trouble.textContent = 'The call couldn’t play. Check your connection and try again.';
    }
  });
}

const badges = [...document.querySelectorAll('.first a.badge')];
const account = $('account');
if (badges.length && account) {
  const get = document.createElement('a');
  get.className = 'go get';
  get.href = badges[0].href;
  get.textContent = 'Get the App';
  get.hidden = true;
  account.before(get);
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  let asked = false;
  const set = () => { asked = false; get.hidden = !(badges[0].getBoundingClientRect().bottom <= 0 && !badges.some(seen)); };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(set); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  set();
}
