/* The first page's own script. Hear a Call plays five of the umpire's built-in calls from a recording kept with the site, each one's
   words lit as it's said. The toss chapter plays the app's own toss. And once the app is on sale, the bar offers Get the App from when the opening's badge has left the screen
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

/* The toss as the app plays it: a film of the app's own toss over its picture, once, when the chapter comes on screen, and again
   from Toss Again. It rests on its last frame, which is the picture. With Reduce Motion nothing moves until it's asked for. */
const films = [...document.querySelectorAll('figure[data-film]')];
const again = $('toss-again');
if (films.length && again) {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // iPhone follows the reader's appearance, as its picture does; Apple Watch is dark in both
  const fileOf = (figure) => `/site/${figure.dataset.film}${figure.classList.contains('iphone') ? (dark.matches ? '-dark' : '-light') : ''}.mp4`;
  const filmOf = (figure) => {
    let film = figure.querySelector('video');
    if (!film) {
      film = document.createElement('video');
      film.muted = true;
      film.playsInline = true;
      film.preload = 'auto';
      film.setAttribute('aria-hidden', 'true');
      film.addEventListener('playing', () => figure.classList.add('filming'));
      film.addEventListener('error', () => figure.classList.remove('filming'));
      figure.append(film);
    }
    const file = fileOf(figure);
    if (film.getAttribute('src') !== file) { figure.classList.remove('filming'); film.src = file; }
    return film;
  };
  const toss = () => {
    for (const figure of films) {
      // a device this layout leaves out has nothing to play
      if (!figure.offsetParent) continue;
      const film = filmOf(figure);
      try { film.currentTime = 0; } catch { /* not ready yet: it starts from the beginning anyway */ }
      film.play().catch(() => figure.classList.remove('filming'));
    }
  };
  again.hidden = false;
  again.addEventListener('click', toss);
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((all) => {
      if (!all.some((one) => one.isIntersecting)) return;
      seen.disconnect();
      if (!still.matches) toss();
    }, { threshold: 0.55 });
    seen.observe(films[0]);
  }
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
