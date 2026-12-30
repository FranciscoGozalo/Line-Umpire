/* What stands around every page, in each of the site's languages (Francisco, 29 December 2026: "Have the site languages available and
   presented like the tennis broker, same for when the user is logged in/logged out"): the bar, the foot and the promise. The app itself is in
   English, and the pages in the other two say so.

   PATHS   where a language's own pages are: /pt-br/help. Your matches, your players and a match's link keep one address, and put the
           words in as they open (site/tongue.js) */
export const LANGS = ['en', 'pt-BR', 'es'];
export const PATHS = { en: '', 'pt-BR': '/pt-br', es: '/es' };
export const TAGS = { en: 'en-GB', 'pt-BR': 'pt-BR', es: 'es' };
const apple = (store) => `Apple, ${store}Apple Intelligence, Apple&nbsp;Watch, Face&nbsp;ID, iCloud, iPhone, iPhone&nbsp;Duo, Touch&nbsp;ID`;
export const CHROME = {
  en: {
    promise: 'Your own umpire, on every court.', skip: 'Skip to the content', yours: 'Your matches', matches: 'Matches', players: 'Players',
    account: 'Your Account', about: 'About {NAME}', language: 'Language', inEnglish: 'This page is in English.',
    foot: [['/help', 'Help'], ['/contact', 'Contact Us'], ['/accessibility', 'Accessibility'], ['/privacy', 'Privacy Policy'], ['/terms', 'Terms of Service']],
    also: 'From the same developer: {BROKER}. Social doubles, perfectly run.',
    credit: (store) => `${apple(store ? 'the Apple logo, ' : '')} and VoiceOver are trademarks of Apple Inc., registered in the U.S. and other countries and regions. App&nbsp;Store is a service mark of Apple Inc.`,
    soon: 'Coming soon to the App&nbsp;Store.', badge: 'Download on the App Store',
  },
  'pt-BR': {
    promise: 'Seu próprio juiz, em cada quadra.', skip: 'Ir para o conteúdo', yours: 'Suas partidas', matches: 'Partidas', players: 'Jogadores',
    account: 'Sua conta', about: 'Sobre o {NAME}', language: 'Idioma', inEnglish: 'Esta página está em inglês.',
    foot: [['/help', 'Ajuda'], ['/contact', 'Fale conosco'], ['/accessibility', 'Acessibilidade'], ['/privacy', 'Política de privacidade'], ['/terms', 'Termos de serviço']],
    also: 'Do mesmo desenvolvedor: {BROKER}. Duplas sociais do jeito certo.',
    credit: (store) => `${apple(store ? 'o logotipo da Apple, ' : '')} e VoiceOver são marcas comerciais da Apple Inc., registradas nos EUA e em outros países e regiões. App&nbsp;Store é uma marca de serviço da Apple Inc.`,
    soon: 'Em breve na App&nbsp;Store.', badge: 'Baixar na App Store',
  },
  es: {
    promise: 'Tu propio árbitro, en cada pista.', skip: 'Saltar al contenido', yours: 'Tus partidos', matches: 'Partidos', players: 'Jugadores',
    account: 'Tu cuenta', about: 'Sobre {NAME}', language: 'Idioma', inEnglish: 'Esta página está en inglés.',
    foot: [['/help', 'Ayuda'], ['/contact', 'Contactar con nosotros'], ['/accessibility', 'Accesibilidad'], ['/privacy', 'Política de privacidad'], ['/terms', 'Condiciones del servicio']],
    also: 'Del mismo desarrollador: {BROKER}. Dobles sociales como un reloj.',
    credit: (store) => `${apple(store ? 'el logotipo de Apple, ' : '')} y VoiceOver son marcas comerciales de Apple Inc., registradas en EE.&nbsp;UU. y en otros países y regiones. App&nbsp;Store es una marca de servicio de Apple Inc.`,
    soon: 'Próximamente en el App&nbsp;Store.', badge: 'Consíguelo en el App Store',
  },
};
// The pages written out in each language, and an address in one of them; every other keeps the one it has.
export const WRITTEN = ['/', '/help', '/contact', '/accessibility', '/privacy', '/thanks', '/404'];
export const pathIn = (lang, path) => { const [, at, rest] = /^([^#?]*)(.*)$/.exec(path); return WRITTEN.includes(at) ? `${PATHS[lang]}${at}${rest}` : path; };
// The Tennis Broker's site has the same three languages at the same addresses, and one address for the pages that word themselves
const BROKER_SITE = 'https://the-tennis-broker.netlify.app';
export const brokerIn = (lang) => `${BROKER_SITE}${PATHS[lang]}/`;
export const linksIn = (lang, html) => html.replace(/(href|action)="(\/[^"]*)"/g, (_, what, path) => `${what}="${pathIn(lang, path)}"`)
  .replaceAll(`"${BROKER_SITE}/"`, `"${brokerIn(lang)}"`).replaceAll(`"${BROKER_SITE}/voices.html"`, `"${BROKER_SITE}/voices.html${lang === 'en' ? '' : `?lang=${lang}`}"`);
