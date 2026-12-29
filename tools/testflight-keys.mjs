/* What signs Umpire, taken from Expo, which keeps it, to a folder nobody else can read: the distribution certificate with its key, its
   password, and a profile for each part of the app. For tools/testflight.py, and gone again as soon as it has signed (README, "Without one of
   Expo's builds"). It is what `eas build --local` does by itself on a Mac.

     EXPO_TOKEN=… node tools/testflight-keys.mjs <an empty folder>

   It prints which parts it has, and until when, and never what is in them. */
import { mkdirSync, readdirSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';

const APP = '@faogozalos-team/line-umpire';
const folder = process.argv[2];
if (!folder || !process.env.EXPO_TOKEN) throw new Error('a folder, and EXPO_TOKEN');
mkdirSync(folder, { recursive: true, mode: 0o700 });
chmodSync(folder, 0o700);
if (readdirSync(folder).length) throw new Error('that folder has something in it');
const keep = (name, what) => writeFileSync(join(folder, name), what, { mode: 0o600 });

const res = await fetch('https://api.expo.dev/graphql', {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.EXPO_TOKEN}` },
  body: JSON.stringify({ query: `query($app: String!) { app { byFullName(fullName: $app) { iosAppCredentials {
    appleAppIdentifier { bundleIdentifier }
    iosAppBuildCredentialsList { iosDistributionType
      distributionCertificate { id certificateP12 certificatePassword validityNotAfter }
      provisioningProfile { provisioningProfile status expiration } } } } } }`, variables: { app: APP } }),
});
const said = await res.json();
if (said.errors) throw new Error(said.errors.map((e) => e.message).join('; ').slice(0, 300));
const certificates = new Map();
for (const part of said.data.app.byFullName.iosAppCredentials) {
  const id = part.appleAppIdentifier.bundleIdentifier;
  const own = part.iosAppBuildCredentialsList.find((c) => c.iosDistributionType === 'APP_STORE');
  if (!own) throw new Error(`${id} has nothing for the App Store`);
  certificates.set(own.distributionCertificate.id, own.distributionCertificate);
  keep(`${id}.mobileprovision`, Buffer.from(own.provisioningProfile.provisioningProfile, 'base64'));
  console.log(id, own.provisioningProfile.status, 'until', own.provisioningProfile.expiration.slice(0, 10));
}
if (certificates.size !== 1) throw new Error('its parts are signed with more than one certificate');
const [one] = certificates.values();
if (!one.certificateP12) throw new Error('Expo keeps the certificate, but not its key');
keep('dist.p12', Buffer.from(one.certificateP12, 'base64'));
keep('password', one.certificatePassword || '');
console.log('one certificate for them all, until', one.validityNotAfter.slice(0, 10));
