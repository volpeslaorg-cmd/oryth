// Applies ORYTH's Android tweaks after npx cap add android.
import fs from 'node:fs';

const versionSource = fs.readFileSync('src/lib/app-version.ts', 'utf8');
const versionMatch = versionSource.match(/APP_VERSION\s*=\s*['"]([0-9]+)\.([0-9]+)\.([0-9]+)['"]/);
if (!versionMatch) throw new Error('Could not read a semantic APP_VERSION from src/lib/app-version.ts.');
const [, majorText, minorText, patchText] = versionMatch;
const ownerVersionName = majorText + '.' + minorText + '.' + patchText;
const publicVersionName = process.env.VITE_STABLE_VERSION || ownerVersionName;
if (!/^[0-9]+[.][0-9]+[.][0-9]+$/.test(publicVersionName)) {
  throw new Error('VITE_STABLE_VERSION must be a semantic x.y.z version.');
}
const versionName = publicVersionName;
const versionCode = Number(majorText) * 10000 + Number(minorText) * 100 + Number(patchText);
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  throw new Error('APP_VERSION produces an invalid Android versionCode.');
}

const gradlePath = 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');
if (!/versionCode\s*=?\s*\d+/.test(gradle) || !/versionName\s*=?\s*["'][^"']+["']/.test(gradle)) {
  throw new Error('Could not locate Android versionCode/versionName in android/app/build.gradle.');
}
gradle = gradle.replace(/versionCode\s*=?\s*\d+/, 'versionCode ' + versionCode);
gradle = gradle.replace(/versionName\s*=?\s*["'][^"']+["']/, 'versionName "' + versionName + '"');
const releaseMatch = gradle.match(/release\\s*\\{([\\s\\S]*?)\\n\\s*\\}/);
if (!releaseMatch) throw new Error('Could not locate the generated Android release buildType; refusing to guess.');
let releaseConfig = releaseMatch[1];
if (/minifyEnabled\\s+(?:false|true)/.test(releaseConfig)) {
  releaseConfig = releaseConfig.replace(/minifyEnabled\\s+(?:false|true)/, 'minifyEnabled true');
} else {
  releaseConfig = '\\n            minifyEnabled true' + releaseConfig;
}
if (/shrinkResources\\s+(?:false|true)/.test(releaseConfig)) {
  releaseConfig = releaseConfig.replace(/shrinkResources\\s+(?:false|true)/, 'shrinkResources true');
} else {
  releaseConfig = '\\n            shrinkResources true' + releaseConfig;
}
gradle = gradle.replace(releaseMatch[0], releaseMatch[0].replace(releaseMatch[1], releaseConfig));
fs.writeFileSync(gradlePath, gradle);

const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let manifest = fs.readFileSync(manifestPath, 'utf8');
manifest = manifest.replace(/android:icon="[^"]+"/, 'android:icon="@mipmap/ic_launcher"');
manifest = manifest.replace(/android:roundIcon="[^"]+"/, 'android:roundIcon="@mipmap/ic_launcher_round"');

if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace('<application', '    <uses-permission android:name="android.permission.INTERNET" />\n\n    <application');
}
if (!manifest.includes('android.permission.REQUEST_INSTALL_PACKAGES')) {
  manifest = manifest.replace('<application', '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n\n    <application');
}

const recoveryFilter = '\n            <intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="com.volpesla.oryth" android:host="auth" android:path="/callback" />\n            </intent-filter>';
if (!manifest.includes('android:scheme="com.volpesla.oryth"')) {
  const launcherEnd = '</intent-filter>';
  const launcherIndex = manifest.indexOf(launcherEnd);
  const activityIndex = manifest.indexOf('</activity>', launcherIndex);
  if (launcherIndex < 0 || activityIndex < 0) throw new Error('Could not locate the Capacitor launcher activity to register the auth deep link.');
  manifest = manifest.slice(0, activityIndex) + recoveryFilter + '\n        ' + manifest.slice(activityIndex);
}

const nativePackage = 'com/volpesla/oryth';
const javaRoot = 'android/app/src/main/java';
const pluginTarget = javaRoot + '/' + nativePackage + '/ApkInstallerPlugin.java';
fs.mkdirSync(javaRoot + '/' + nativePackage, { recursive: true });
fs.copyFileSync('scripts/android/ApkInstallerPlugin.java', pluginTarget);

const xmlDir = 'android/app/src/main/res/xml';
fs.mkdirSync(xmlDir, { recursive: true });
fs.copyFileSync('scripts/android/file_paths.xml', xmlDir + '/oryth_file_paths.xml');

if (!manifest.includes('com.volpesla.oryth.fileprovider')) {
  const provider = '\n        <provider\n            android:name="androidx.core.content.FileProvider"\n            android:authorities="com.volpesla.oryth.fileprovider"\n            android:exported="false"\n            android:grantUriPermissions="true">\n            <meta-data\n                android:name="android.support.FILE_PROVIDER_PATHS"\n                android:resource="@xml/oryth_file_paths" />\n        </provider>';
  manifest = manifest.replace('</application>', provider + '\n    </application>');
}

function findFile(root, fileName) {
  if (!fs.existsSync(root)) return null;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const fullPath = root + '/' + entry.name;
    if (entry.isDirectory()) {
      const found = findFile(fullPath, fileName);
      if (found) return found;
    } else if (entry.name === fileName) {
      return fullPath;
    }
  }
  return null;
}

const javaMain = findFile(javaRoot, 'MainActivity.java');
const kotlinMain = findFile(javaRoot, 'MainActivity.kt');
if (javaMain) {
  let source = fs.readFileSync(javaMain, 'utf8');
  if (!source.includes('ApkInstallerPlugin.class')) {
    if (/onCreate\s*\(/.test(source)) {
      source = source.replace(/(super\.onCreate\s*\()/, 'registerPlugin(ApkInstallerPlugin.class);\n        $1');
    } else {
      source = source.replace(
        /class MainActivity extends BridgeActivity\s*\{\s*\}/,
        'class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(ApkInstallerPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n}',
      );
    }
  }
  if (!source.includes('enableOrythImmersiveMode')) {
    const immersiveMethod = [
      '    private void enableOrythImmersiveMode() {',
      '        if (android.os.Build.VERSION.SDK_INT >= 30) {',
      '            getWindow().setDecorFitsSystemWindows(false);',
      '            android.view.WindowInsetsController controller = getWindow().getInsetsController();',
      '            if (controller != null) {',
      '                controller.hide(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());',
      '                controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);',
      '            }',
      '        } else {',
      '            getWindow().getDecorView().setSystemUiVisibility(',
      '                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY',
      '                | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN',
      '                | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION',
      '                | android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN',
      '                | android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION',
      '                | android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE',
      '            );',
      '        }',
      '    }',
      '',
      '    @Override',
      '    public void onWindowFocusChanged(boolean hasFocus) {',
      '        super.onWindowFocusChanged(hasFocus);',
      '        if (hasFocus) enableOrythImmersiveMode();',
      '    }',
    ].join('\n');
    source = source.replace(/\n\s*}\s*$/, '\n' + immersiveMethod + '\n}');
    source = source.replace(/super\.onCreate\(savedInstanceState\);/, 'super.onCreate(savedInstanceState);\n        enableOrythImmersiveMode();');
  }
  fs.writeFileSync(javaMain, source);
} else if (kotlinMain) {
  let source = fs.readFileSync(kotlinMain, 'utf8');
  if (!source.includes('ApkInstallerPlugin::class.java')) {
    source = source.replace(/class MainActivity : BridgeActivity\(\)/, 'class MainActivity : BridgeActivity() {\n    override fun onCreate(savedInstanceState: android.os.Bundle?) {\n        registerPlugin(ApkInstallerPlugin::class.java)\n        super.onCreate(savedInstanceState)\n    }\n}');
  }
  if (!source.includes('enableOrythImmersiveMode')) {
    const immersiveMethod = [
      '    private fun enableOrythImmersiveMode() {',
      '        if (android.os.Build.VERSION.SDK_INT >= 30) {',
      '            window.setDecorFitsSystemWindows(false)',
      '            window.insetsController?.let { controller ->',
      '                controller.hide(android.view.WindowInsets.Type.statusBars() or android.view.WindowInsets.Type.navigationBars())',
      '                controller.systemBarsBehavior = android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE',
      '            }',
      '        } else {',
      '            @Suppress("DEPRECATION")',
      '            window.decorView.systemUiVisibility = (',
      '                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY',
      '                or android.view.View.SYSTEM_UI_FLAG_FULLSCREEN',
      '                or android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION',
      '                or android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN',
      '                or android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION',
      '                or android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE',
      '            )',
      '        }',
      '    }',
      '',
      '    override fun onWindowFocusChanged(hasFocus: Boolean) {',
      '        super.onWindowFocusChanged(hasFocus)',
      '        if (hasFocus) enableOrythImmersiveMode()',
      '    }',
    ].join('\n');
    source = source.replace(/\n}\s*$/, '\n' + immersiveMethod + '\n}');
    source = source.replace(/super\.onCreate\(savedInstanceState\)/, 'super.onCreate(savedInstanceState)\n        enableOrythImmersiveMode()');
  }
  fs.writeFileSync(kotlinMain, source);
} else {
  throw new Error('Could not find generated Capacitor MainActivity to register the APK installer plugin.');
}

fs.writeFileSync(manifestPath, manifest);

const stylesPath = 'android/app/src/main/res/values/styles.xml';
let styles = fs.readFileSync(stylesPath, 'utf8');
styles = styles.replace(
  '<item name="android:background">@null</item>',
  '<item name="android:background">#030912</item>\n        <item name="android:windowBackground">#030912</item>',
);
fs.writeFileSync(stylesPath, styles);

const bgPath = 'android/app/src/main/res/values/ic_launcher_background.xml';
if (fs.existsSync(bgPath)) {
  fs.writeFileSync(bgPath, fs.readFileSync(bgPath, 'utf8').replace(/#FFFFFF/gi, '#030912'));
}

console.log('android project patched (public display version ' + versionName + ', owner build code ' + versionCode + ')');
