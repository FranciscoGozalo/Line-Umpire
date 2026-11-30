/* Line Umpire on the Apple Watch: Start Calling and Stop, Mute, the latest call large, the session's calls seen from
   above, the match's score with a Point button for each player, and a tap on the wrist for each "Out". A SwiftUI app
   beside the iPhone app, added to the Xcode project at each prebuild by @bacons/apple-targets (as The Tennis Broker's
   Watch app is), embedded in the iPhone app and signed with an App ID of its own:
   com.franciscogozalo.lineumpire.watchkitapp (README, "The Apple Watch app's signing"). It talks to the iPhone app
   through WatchConnectivity: modules/watch-link on the iPhone's side, WatchLink.swift here, in the formats of
   src/core/watch.js. No capabilities and no entitlements. */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'LineUmpireWatch',
  displayName: 'Line Umpire',
  bundleIdentifier: '.watchkitapp',
  deploymentTarget: '10.0',
  icon: '../../assets/icon.png',
  colors: { $accent: '#30D158' },
});
