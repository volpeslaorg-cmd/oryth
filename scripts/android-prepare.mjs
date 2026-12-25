// Applies ORYTH's Android tweaks after `npx cap add android`:
// - keeps INTERNET permission because optional Supabase accounts/cloud backup need network access
// - dark window background behind the WebView
// - dark adaptive icon background
// Usage: node scripts/android-prepare.mjs
import fs from 'node:fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');

// Cloud authentication and backup require network access. Capacitor normally
// adds this permission; make sure it remains present after native generation.
if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace(
    '<application',
    '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application',
  );
}
fs.writeFileSync(manifestPath, manifest);

const stylesPath = 'android/app/src/main/res/values/styles.xml';
let styles = fs.readFileSync(stylesPath, 'utf8');
manifest = manifest;
styles = styles.replace(
  '<item name="android:background">@null</item>',
  '<item name="android:background">#070b18</item>\n        <item name="android:windowBackground">#070b18</item>'
);
fs.writeFileSync(stylesPath, styles);

const bgPath = 'android/app/src/main/res/values/ic_launcher_background.xml';
if (fs.existsSync(bgPath)) {
  fs.writeFileSync(bgPath, fs.readFileSync(bgPath, 'utf8').replace(/#FFFFFF/gi, '#070b18'));
}

console.log('android project patched (INTERNET permission retained for Supabase)');
