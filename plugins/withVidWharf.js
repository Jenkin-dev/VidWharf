const { withAndroidManifest, withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) => {
  config = withAndroidManifest(config, (c) => {
    const main = c.modResults.manifest.application[0].activity.find((a) => a.$['android:name'] === '.MainActivity');
    main['intent-filter'].push({
      action: [{ $: { 'android:name': 'android.intent.action.SEND' } }],
      category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
      data: [{ $: { 'android:mimeType': 'text/plain' } }],
    });
    return c;
  });
  // Also strips other CPU types from the yt-dlp and FFmpeg libraries
  return withAppBuildGradle(config, (c) => {
    c.modResults.contents += '\nandroid { defaultConfig { ndk { abiFilters "arm64-v8a" } } }\n';
    return c;
  });
};
