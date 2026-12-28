/* Umpire on the Apple Watch, in SwiftUI: added to the Xcode project at each prebuild by @bacons/apple-targets, embedded
   in the iPhone app, and signed with an App ID of its own (com.franciscogozalo.lineumpire.watchkitapp, the one Line
   Umpire's Watch app had). It keeps the score by itself, in silence; Health is asked for so that a match can run as a
   tennis workout (Workout.swift), and the App ID needs that capability turned on before it is signed. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'UmpireWatch',
  // under its icon, as under iPhone's (app.json CFBundleDisplayName): beside Tennis Broker, the two read as one family
  displayName: 'Tennis Umpire',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/icon.png',
  colors: { $accent: '#D7F24A' },
  frameworks: ['HealthKit', 'CoreMotion'],
  entitlements: { 'com.apple.developer.healthkit': true },
});
