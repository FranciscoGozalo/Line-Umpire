/* The light on the ground (style.css .ground b) comes up as each of its pictures arrives. Left to the stylesheet it jumped from plain to
   green, all at once, behind words already being read: over a second after them on a slow line (30 December 2026). Where they are here at
   once, as on every page after the first, it is simply there. */
const AT_ONCE = 150;
const began = performance.now();

function light() {
  for (const b of document.querySelectorAll('.ground b')) {
    const { display, backgroundImage } = getComputedStyle(b);
    const [, address] = /url\("?([^")]+)/.exec(backgroundImage) || [];
    const lit = () => { if (performance.now() - began < AT_ONCE) b.style.transition = 'none'; b.classList.add('lit'); };
    // with more contrast there is no light, so nothing to wait for
    if (!address || display === 'none') { lit(); continue; }
    const picture = new Image();
    picture.src = address;
    picture.decode().then(lit, lit);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', light); else light();
