/* The first page's own script. What plays on it: films of the app's own screens over their pictures (tools/films.mjs), each with its button
   under it. The toss plays once by itself, without a sound, as its chapter comes on screen, and again when asked; a game of the umpire's
   calls and a reel only when asked, with their sound. And once the app is on sale, the bar offers Get the App from when the opening's
   badge has left the screen until the closing one is on it: the site's own button, never Apple's badge, and never on screen with one. */
const $ = (id) => document.getElementById(id);
// the few words it puts on the page itself, in the page's language
const SAY = {
  en: { stop: 'Stop', trouble: 'It couldn’t play. Check your connection and try again.', get: 'Get the App' },
  'pt-BR': { stop: 'Parar', trouble: 'Não foi possível reproduzir. Verifique sua conexão e tente de novo.', get: 'Baixar o app' },
  es: { stop: 'Detener', trouble: 'No se ha podido reproducir. Comprueba tu conexión y vuelve a intentarlo.', get: 'Descargar la app' },
}[document.documentElement.dataset.language] || {};

const dark = matchMedia('(prefers-color-scheme: dark)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
/* A film over its picture, asked for only once it is to play. iPhone follows the reader's appearance, as its picture does; a reel is a
   reel in both. */
const fileOf = (figure) => `/site/${figure.dataset.film}${figure.classList.contains('screening') ? '' : dark.matches ? '-dark' : '-light'}.mp4`;
function filmOf(figure, silent) {
  let film = figure.querySelector('video');
  if (!film) {
    film = document.createElement('video');
    film.muted = silent;
    film.playsInline = true;
    film.preload = 'auto';
    film.setAttribute('aria-hidden', 'true');
    film.addEventListener('playing', () => figure.classList.add('filming'));
    film.addEventListener('error', () => figure.classList.remove('filming'));
    figure.append(film);
  }
  const file = fileOf(figure);
  if (film.getAttribute('src') !== file) { figure.classList.remove('filming'); film.src = file; }
  try { film.currentTime = 0; } catch { /* not ready yet: it starts from the beginning anyway */ }
  return film;
}
const buttonOf = (figure) => figure.closest('.plays').querySelector('.hear-button');

/* The toss rests on its last frame, which is the picture. With Reduce Motion nothing moves until it's asked for. */
const tossed = document.querySelector('figure[data-film="toss-iphone"]');
if (tossed) {
  const toss = () => { filmOf(tossed, true).play().catch(() => tossed.classList.remove('filming')); };
  const again = buttonOf(tossed);
  again.hidden = false;
  again.addEventListener('click', toss);
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver((all) => {
      if (!all.some((one) => one.isIntersecting)) return;
      seen.disconnect();
      if (!still.matches) toss();
    }, { threshold: 0.55 });
    seen.observe(tossed);
  }
}

/* With their sound: one at a time, stopped by the button that started it, by the other's, or once iPhone has left the screen. */
let stop = () => {}; // whatever is playing
for (const figure of document.querySelectorAll('figure[data-film="game-iphone"],figure[data-film="reel"]')) {
  const button = buttonOf(figure);
  const label = button.querySelector('.hear-label');
  const says = label.textContent;
  const trouble = figure.closest('.plays').querySelector('.play-trouble');
  let film = null;
  const rest = () => {
    if (film) film.pause();
    figure.classList.remove('filming');
    button.classList.remove('playing');
    button.style.minWidth = '';
    label.textContent = says;
    if (stop === rest) stop = () => {};
  };
  const play = async () => {
    stop();
    stop = rest;
    trouble.textContent = '';
    button.style.minWidth = `${button.offsetWidth}px`; // Stop is a shorter word: the disc stays under the finger
    button.classList.add('playing');
    label.textContent = SAY.stop;
    const first = !film;
    film = filmOf(figure, false);
    if (first) {
      // over, or stopped from somewhere else: headphones, a keyboard's own keys, another app
      for (const done of ['ended', 'pause']) film.addEventListener(done, rest);
      film.addEventListener('error', () => { if (!film.getAttribute('src')) return; film.removeAttribute('src'); rest(); trouble.textContent = SAY.trouble; });
    }
    try { await film.play(); } catch (e) {
      if (e.name === 'AbortError') return; // stopped before it began
      film.removeAttribute('src'); // asked for afresh the next time
      rest();
      trouble.textContent = SAY.trouble;
    }
  };
  button.hidden = false;
  button.addEventListener('click', () => { if (button.classList.contains('playing')) rest(); else play(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(([one]) => { if (!one.isIntersecting && button.classList.contains('playing')) rest(); }).observe(figure);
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
  const set = () => { asked = false; const was = get.hidden; get.hidden = !(badges[0].isConnected && badges[0].getBoundingClientRect().bottom <= 0 && !badges.some(seen)); if (was !== get.hidden) fit(); };
  const ask = () => { if (!asked) { asked = true; requestAnimationFrame(set); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { ask(); fit(); });
  set();
}
