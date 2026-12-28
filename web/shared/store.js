/* Where the app is sold: the one setting the site's pages go by (build.mjs fills them as the site is built).

   Empty until the app is on the App Store. While it is empty, wherever the way to the app belongs a page says "Coming soon to the
   App Store." in the site's own type, with no badge and no link. Once it holds the app's address there, Apple's own badge stands in
   that place and opens it: Apple's artwork, unaltered (public/app-store-badge.svg), one to a layout, with Apple's credit line in the foot.

   The app's page will be https://apps.apple.com/app/id6840455085 (the number is the app's Apple ID; src/core/brand.js has it for
   Rate Umpire). Set it here on the day the app goes on sale, and build. Nothing says a price: that is for the App Store to show. */
export const APP_STORE = '';
