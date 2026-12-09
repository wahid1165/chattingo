const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Ensures Android 12-16 permits microphone foreground service & wake lock
 * so WebRTC voice calls continue when minimized or when screen is turned off.
 */
module.exports = function withBackgroundVoice(config) {
  return withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    if (!Array.isArray(manifest['uses-permission'])) {
      manifest['uses-permission'] = [];
    }
    const requiredPerms = [
      'android.permission.RECORD_AUDIO',
      'android.permission.MODIFY_AUDIO_SETTINGS',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_MICROPHONE',
      'android.permission.WAKE_LOCK',
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.BLUETOOTH_CONNECT',
    ];
    for (const perm of requiredPerms) {
      const exists = manifest['uses-permission'].some(
        (p) => p.$ && p.$['android:name'] === perm
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }

    const app = manifest.application && manifest.application[0];
    if (app) {
      if (!Array.isArray(app.service)) {
        app.service = [];
      }
      const svcName = 'com.asterinet.react.bgactions.RNBackgroundActionsTask';
      const existingSvc = app.service.find(
        (s) => s.$ && (s.$['android:name'] === svcName || s.$['android:name'] === '.RNBackgroundActionsTask')
      );
      if (existingSvc) {
        existingSvc.$['android:foregroundServiceType'] = 'microphone';
        existingSvc.$['android:exported'] = 'false';
      } else {
        app.service.push({
          $: {
            'android:name': svcName,
            'android:foregroundServiceType': 'microphone',
            'android:exported': 'false',
          },
        });
      }
    }

    return mod;
  });
};
