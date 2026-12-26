/* Umpire on the Watch's face: a complication that opens the app, in every place a face has for one, and in the Smart Stack. It
   is a WidgetKit extension inside the Watch app, with an App ID of its own (com.franciscogozalo.lineumpire.watchkitapp.face). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch-widget',
  name: 'UmpireFace',
  displayName: 'Umpire',
  bundleIdentifier: '.watchkitapp.face',
  deploymentTarget: '10.0',
  colors: { $accent: '#D7F24A' },
});
