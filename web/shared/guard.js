/* What a browser may do with this site's pages: load nothing from elsewhere, and stand in no other site's frame. netlify.toml says it for
   the files Netlify serves; its rules never reach what a function answers, so the page a match's link opens and the server's answers say it
   themselves (test/site.test.mjs holds the two to the same words). */
export const GUARD = {
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};
