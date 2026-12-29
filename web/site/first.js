/* The first page's own script. Hear a Call plays five of the umpire's built-in calls from a recording kept with the site, each one's
   words lit as it's said. The toss chapter plays the app's own toss. And once the app is on sale, the bar offers Get the App from when the opening's badge has left the screen
   until the closing one is on it: the site's own button, never Apple's badge, and never on screen with one. */
const $ = (id) => document.getElementById(id);
// the few words it puts on the page itself, in the page's language
const SAY = {
  en: { stop: 'Stop', trouble: 'The call couldn’t play. Check your connection and try again.', get: 'Get the App' },
  'pt-BR': { stop: 'Parar', trouble: 'Não foi possível tocar o anúncio. Verifique sua conexão e tente de novo.', get: 'Baixar o App' },
  es: { stop: 'Parar', trouble: 'No se ha podido reproducir. Comprueba tu conexión y vuelve a intentarlo.', get: 'Descargar la app' },
}[document.documentElement.dataset.language] || {};

const hear = $('hear');
if (hear) {
  const label = hear.querySelector('.hear-label');
  const lines = [...document.querySelectorAll('#hear-words span')];
  const hears = label.textContent;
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
    label.textContent = hears;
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
      label.textContent = SAY.stop;
      light();
    } catch {
      rest();
      trouble.textContent = SAY.trouble;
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

/* Everything else, on a phone (first.css .tiles): each name a button that opens its line. Turned wider, it is as it was. */
const more = document.getElementById('more');
if (more) {
  const phone = matchMedia('(max-width: 599px)');
  const tiles = [...more.querySelectorAll('.tiles li')].map((li) => ({ li, icon: li.querySelector('.icon'), name: li.querySelector('h3'), line: li.querySelector('p') }));
  const lay = () => {
    const taps = phone.matches;
    if (taps === more.classList.contains('taps')) return;
    tiles.forEach(({ li, icon, name, line }, i) => {
      if (taps) {
        const tile = document.createElement('button');
        const label = document.createElement('span');
        line.id = `more-${i + 1}`;
        tile.type = 'button';
        tile.className = 'tile';
        tile.setAttribute('aria-expanded', 'false');
        tile.setAttribute('aria-controls', line.id);
        label.append(...name.childNodes);
        tile.append(icon, label);
        tile.addEventListener('click', () => {
          const open = tile.getAttribute('aria-expanded') !== 'true';
          tile.setAttribute('aria-expanded', String(open));
          line.hidden = !open;
        });
        name.append(tile);
      } else {
        const tile = name.querySelector('.tile');
        name.append(...tile.querySelector('span').childNodes);
        li.prepend(icon);
        tile.remove();
      }
      line.hidden = taps;
    });
    more.classList.toggle('taps', taps);
  };
  phone.addEventListener('change', lay);
  lay();
}

const badges = [...document.querySelectorAll('.first a.badge')];
const account = $('account');
if (badges.length && account) {
  const get = document.createElement('a');
  get.className = 'go get';
  get.href = badges[0].href;
  get.textContent = SAY.get;
  get.hidden = true;
  account.parentElement.prepend(get);
  // the name gives way too, wherever the two of them don't fit on one line: measured, since each language's words are their own length
  const bar = document.getElementById('top');
  const wrap = bar.querySelector('.wrap');
  const fit = () => { bar.classList.remove('tight'); bar.classList.toggle('tight', !get.hidden && get.getBoundingClientRect().right > wrap.getBoundingClientRect().right - parseFloat(getComputedStyle(wrap).paddingRight) + 0.5); };
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  let asked = false;
  const set = () => { asked = false; const was = get.hidden; get.hidden = !(badges[0].getBoundingClientRect().bottom <= 0 && !badges.some(seen)); if (was !== get.hidden) fit(); };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(set); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { ask(); fit(); });
  set();
}
