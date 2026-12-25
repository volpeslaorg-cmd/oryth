// Applies ORYTH's Android tweaks after `npx cap add android`:
// - no INTERNET permission (the app is fully offline)
// - dark window background behind the WebView
// - dark adaptive icon background
// Usage: node scripts/android-prepare.mjs
import fs from 'node:fs';

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(
  /[ \t]*<!-- Permissions -->\s*\n\s*<uses-permission android:name="android\.permission\.INTERNET" \/>\s*\n?/,
  '    <!-- No internet permission: the app is fully offline. -->\n'
);
fs.writeFileSync(manifestPath, manifest);

const stylesPath = 'android/app/src/main/res/values/styles.xml';
let styles = fs.readFileSync(stylesPath, 'utf8');
styles = styles.replace(
  '<item name="android:background">@null</item>',
  '<item name="android:background">#070b18</item>\n        <item name="android:windowBackground">#070b18</item>'
);
fs.writeFileSync(stylesPath, styles);

const bgPath = 'android/app/src/main/res/values/ic_launcher_background.xml';
if (fs.existsSync(bgPath)) {
  fs.writeFileSync(bgPath, fs.readFileSync(bgPath, 'utf8').replace(/#FFFFFF/gi, '#070b18'));
}

console.log('android project patched');
