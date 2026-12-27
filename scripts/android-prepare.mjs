// Applies ORYTH's Android tweaks after `npx cap add android`:
// - keeps INTERNET permission because optional Supabase accounts/cloud backup need network access
// - dark window background behind the WebView
// - dark adaptive icon background
// - Android versionCode/versionName aligned with src/lib/app-version.ts
// Usage: node scripts/android-prepare.mjs
import fs from 'node:fs';

const versionSource = fs.readFileSync('src/lib/app-version.ts', 'utf8');
const versionMatch = versionSource.match(/APP_VERSION\s*=\s*['"]([0-9]+)\.([0-9]+)\.([0-9]+)['"]/);
if (!versionMatch) throw new Error('Could not read a semantic APP_VERSION from src/lib/app-version.ts.');
const [, majorText, minorText, patchText] = versionMatch;
const versionName = `${majorText}.${minorText}.${patchText}`;
const versionCode = Number(majorText) * 10000 + Number(minorText) * 100 + Number(patchText);
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  throw new Error('APP_VERSION produces an invalid Android versionCode.');
}

const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
if (!/versionCode\s*=?\s*\d+/.test(gradle) || !/versionName\s*=?\s*["'][^"']+["']/.test(gradle)) {
  throw new Error('Could not locate Android versionCode/versionName in android/app/build.gradle.');
}
gradle = gradle.replace(/versionCode\s*=?\s*\d+/, `versionCode ${versionCode}`);
gradle = gradle.replace(/versionName\s*=?\s*["'][^"']+["']/, `versionName "${versionName}"`);
fs.writeFileSync(gradlePath, gradle);

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');

// Explicitly bind both launcher variants to the freshly generated official icon.
manifest = manifest.replace(/android:icon="[^"]+"/, 'android:icon="@mipmap/ic_launcher"');
manifest = manifest.replace(/android:roundIcon="[^"]+"/, 'android:roundIcon="@mipmap/ic_launcher_round"');


// Cloud authentication and backup require network access. Capacitor normally
// adds this permission; make sure it remains present after native generation.
if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace(
    '<application',
    '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application',
  );
}
// Route Supabase password-recovery links back into the installed ORYTH app.
const recoveryFilter = `\n            <intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="com.volpesla.oryth" android:host="auth" android:path="/callback" />\n            </intent-filter>`;
if (!manifest.includes('android:scheme="com.volpesla.oryth"')) {
  const launcherEnd = '</intent-filter>';
  const launcherIndex = manifest.indexOf(launcherEnd);
  const activityEnd = '</activity>';
  const activityIndex = manifest.indexOf(activityEnd, launcherIndex);
  if (launcherIndex < 0 || activityIndex < 0) throw new Error('Could not locate the Capacitor launcher activity to register the auth deep link.');
  manifest = manifest.slice(0, activityIndex) + recoveryFilter + '\n        ' + manifest.slice(activityIndex);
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

console.log(`android project patched (version ${versionName}, code ${versionCode}; INTERNET permission retained for Supabase)`);
