/* Which language a visitor reads, and what a page does about it, from plain values (site/language.js gathers them; tested by
   test/language.test.mjs). The Tennis Broker's own rules, so that the two sites behave alike.

     page        the language the page is written in, '' for one that puts its own words in
     alternates  { lang: address }, the page in each language, itself among them; {} where it has no others
     asked       ?lang=, chosen: the flag's choice kept in this browser, tab: what this tab has been reading, tags: the browser's own
     → want      the visitor's language
       current   the one shown as chosen
       go        the address to move on to, or null
       note      whether the page is in English and the visitor reads another it isn't written in */
export function fromTags(tags, offered) {
  for (const tag of tags) {
    const two = String(tag || '').toLowerCase().slice(0, 2);
    const lang = offered.find((l) => l.toLowerCase().slice(0, 2) === two);
    if (lang) return lang;
  }
  return 'en';
}
export function decide({ page = '', alternates = {}, asked = '', chosen = '', tab = '', tags = [], offered = ['en'] }) {
  const on = (l) => (offered.includes(l) ? l : '');
  const want = on(asked) || on(chosen) || on(tab) || fromTags(tags, offered);
  const family = Object.keys(alternates).some((l) => l !== page);
  // the English address goes on to the visitor's language; one in another language is shown as it is, unless it asks for one itself
  const go = family && want !== page && alternates[want] && (page === 'en' || on(asked)) ? alternates[want] : null;
  return { want, current: page && family ? page : want, go, note: page === 'en' && want !== 'en' && !alternates[want], family };
}
/* Where a link to The Tennis Broker's site leads: it has the same languages and reads the browser's own, so someone reading in another than
   their browser's (English on a phone in Spanish, or Spanish chosen with the flag) takes it along, unless the address is in it already. */
export function takenAlong(href, { current, tags = [], offered = ['en'] }) {
  const to = new URL(href);
  const says = offered.some((l) => l !== 'en' && to.pathname.startsWith(`/${l.toLowerCase()}/`));
  if (!says && current !== fromTags(tags, offered) && !to.searchParams.has('lang')) to.searchParams.set('lang', current);
  return to.href;
}
