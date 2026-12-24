/* capacitor-app/prepare-android.mjs - Laser Arena AR Capacitor 8 Android Prep Script */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const mode = process.argv[2] || '';
const CAP_DIR = path.resolve('cap-build');
const WWW_DIR = path.join(CAP_DIR, 'www');
const DIST_DIR = path.resolve('dist');
const ANDROID_DIR = path.join(CAP_DIR, 'android');

function stageWebBundle() {
  fs.rmSync(CAP_DIR, { recursive: true, force: true });
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(WWW_DIR, { recursive: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const cfgSrc = path.resolve('capacitor-app', 'capacitor.config.json');
  if (!fs.existsSync(cfgSrc)) {
    throw new Error('capacitor-app/capacitor.config.json not found');
  }
  if (!fs.existsSync(path.resolve('index.html'))) {
    throw new Error('index.html not found in repository root');
  }

  fs.copyFileSync(cfgSrc, path.join(CAP_DIR, 'capacitor.config.json'));

  let count = 0;
  for (const name of ['index.html', 'offline.html', 'manifest.json']) {
    const src = path.resolve(name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(WWW_DIR, name));
      count++;
    }
  }

  for (const entry of fs.readdirSync('.', { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if ((ext === '.js' || ext === '.css') && entry.name !== 'sw.js') {
      fs.copyFileSync(path.resolve(entry.name), path.join(WWW_DIR, entry.name));
      count++;
    }
  }

  for (const dirName of ['models', 'images']) {
    const srcDir = path.resolve(dirName);
    if (fs.existsSync(srcDir) && fs.statSync(srcDir).isDirectory()) {
      fs.cpSync(srcDir, path.join(WWW_DIR, dirName), { recursive: true });
      console.log(`Copied folder: ${dirName}/`);
    }
  }

  // APK के अंदर लोकल फ़ाइलें बंडल्ड होती हैं, इसलिए सर्विस वर्कर को सुरक्षित निष्क्रिय करें
  const safeSw = [
    "self.addEventListener('install', () => self.skipWaiting());",
    "self.addEventListener('activate', (event) => {",
    '  event.waitUntil(',
    '    caches.keys()',
    '      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))',
    '      .then(() => self.registration.unregister())',
    '  );',
    '});',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(WWW_DIR, 'sw.js'), safeSw, 'utf8');

  console.log(`Staged ${count} root files + sw.js stub into cap-build/www`);
}

function patchManifest() {
  const manifestPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml');
  let xml = fs.readFileSync(manifestPath, 'utf8');

  const perms = [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.CAMERA',
    'android.permission.RECORD_AUDIO',
    'android.permission.MODIFY_AUDIO_SETTINGS'
  ];
  const features = [
    'android.hardware.camera',
    'android.hardware.camera.autofocus',
    'android.hardware.microphone',
    'android.hardware.sensor.gyroscope'
  ];

  const inserts = [];
  for (const p of perms) {
    if (!xml.includes(`android:name="${p}"`)) {
      inserts.push(`    <uses-permission android:name="${p}" />`);
    }
  }
  for (const f of features) {
    if (!xml.includes(`android:name="${f}"`)) {
      inserts.push(`    <uses-feature android:name="${f}" android:required="false" />`);
    }
  }
  if (inserts.length > 0) {
    xml = xml.replace('<application', `${inserts.join('\n')}\n\n    <application`);
  }

  const activityRegex = /<activity\b[^>]*android:name="\.MainActivity"[^>]*>/;
  const match = xml.match(activityRegex);
  if (!match) {
    throw new Error('MainActivity <activity> tag not found in AndroidManifest.xml');
  }

  let openTag = match[0];
  if (!openTag.includes('android:screenOrientation=')) {
    openTag = openTag.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:screenOrientation="sensorLandscape"'
    );
  }
  if (!openTag.includes('android:launchMode=')) {
    openTag = openTag.replace(
      'android:name=".MainActivity"',
      'android:name=".MainActivity"\n            android:launchMode="singleTask"'
    );
  }
  xml = xml.replace(match[0], openTag);

  if (!xml.includes('android:scheme="com.laserarena.ar"')) {
    const startIdx = xml.indexOf(openTag);
    const closeIdx = xml.indexOf('</activity>', startIdx);
    if (closeIdx === -1) {
      throw new Error('Closing </activity> tag not found for MainActivity');
    }
    const deepLink = [
      '',
      '            <intent-filter>',
      '                <action android:name="android.intent.action.VIEW" />',
      '                <category android:name="android.intent.category.DEFAULT" />',
      '                <category android:name="android.intent.category.BROWSABLE" />',
      '                <data android:scheme="com.laserarena.ar" android:host="auth" android:pathPrefix="/callback" />',
      '            </intent-filter>',
      '        '
    ].join('\n');
    xml = xml.slice(0, closeIdx) + deepLink + xml.slice(closeIdx);
  }

  fs.writeFileSync(manifestPath, xml, 'utf8');
  console.log('Patched AndroidManifest.xml');
}

function writeMainActivity() {
  const javaPath = path.join(
    ANDROID_DIR, 'app', 'src', 'main', 'java', 'com', 'laserarena', 'ar', 'MainActivity.java'
  );
  fs.mkdirSync(path.dirname(javaPath), { recursive: true });

  const javaCode = `package com.laserarena.ar;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }
}
`;
  fs.writeFileSync(javaPath, javaCode, 'utf8');
  console.log('Wrote MainActivity.java');
}

function patchGradle() {
  const gradlePath = path.join(ANDROID_DIR, 'app', 'build.gradle');
  let gradle = fs.readFileSync(gradlePath, 'utf8');

  const vCode = parseInt(process.env.VERSION_CODE || '1', 10);
  const vName = String(process.env.VERSION_NAME || '4.0.3').replace(/[^0-9A-Za-z._-]/g, '');
  if (!Number.isFinite(vCode) || vCode < 1) {
    throw new Error(`Invalid VERSION_CODE: ${process.env.VERSION_CODE}`);
  }

  if (!/versionCode\s+\d+/.test(gradle) || !/versionName\s+"[^"]*"/.test(gradle)) {
    throw new Error('versionCode/versionName not found in app/build.gradle');
  }
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${vCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${vName}"`);

  if (process.env.BUILD_TYPE === 'release') {
    if (!/signingConfigs\s*\{/.test(gradle)) {
      if (!/buildTypes\s*\{/.test(gradle)) {
        throw new Error('buildTypes block not found in app/build.gradle');
      }
      const signingBlock = [
        'signingConfigs {',
        '        release {',
        '            storeFile file("release.keystore")',
        '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
        '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
        '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
        '        }',
        '    }',
        '',
        '    buildTypes {'
      ].join('\n');
      gradle = gradle.replace(/buildTypes\s*\{/, signingBlock);
    }

    // केवल buildTypes { } के अंदर वाले release { } में ही signingConfig जोड़ें
    if (!/signingConfig\s+signingConfigs\.release/.test(gradle)) {
      const btIdx = gradle.search(/buildTypes\s*\{/);
      if (btIdx === -1) {
        throw new Error('buildTypes block not found in app/build.gradle');
      }
      const beforeBt = gradle.slice(0, btIdx);
      const fromBt = gradle.slice(btIdx);
      if (!/release\s*\{/.test(fromBt)) {
        throw new Error('release block not found inside buildTypes in app/build.gradle');
      }
      gradle = beforeBt + fromBt.replace(
        /release\s*\{/,
        'release {\n            signingConfig signingConfigs.release'
      );
    }
  }

  fs.writeFileSync(gradlePath, gradle, 'utf8');
  console.log(`Patched app/build.gradle -> v${vName} (code ${vCode})`);
}

function generateIcons() {
  const iconSrc = path.join(WWW_DIR, 'images', 'icon.png');
  console.log('Generating icons from:', iconSrc);
  if (!fs.existsSync(iconSrc)) {
    throw new Error(`Icon source missing: ${iconSrc}`);
  }

  const hasPil = spawnSync('python3', ['-c', 'import PIL'], { stdio: 'ignore' }).status === 0;
  if (!hasPil) {
    console.log('Installing Pillow for icon resizing...');
    let pip = spawnSync('python3', ['-m', 'pip', 'install', '--quiet', '--break-system-packages', 'pillow'], {
      stdio: 'inherit'
    });
    if (pip.status !== 0) {
      pip = spawnSync('python3', ['-m', 'pip', 'install', '--quiet', 'pillow'], { stdio: 'inherit' });
    }
    if (pip.status !== 0) {
      throw new Error('Pillow installation failed');
    }
  }

  const pyScript = [
    'import os, glob',
    'from PIL import Image, ImageDraw',
    '',
    "src = os.path.join('cap-build', 'www', 'images', 'icon.png')",
    "res = os.path.join('cap-build', 'android', 'app', 'src', 'main', 'res')",
    'bg_color = (4, 16, 40, 255)',
    "icon = Image.open(src).convert('RGBA')",
    "print('Loaded icon:', src, icon.size)",
    '',
    'densities = {',
    "    'mipmap-mdpi': (48, 108),",
    "    'mipmap-hdpi': (72, 162),",
    "    'mipmap-xhdpi': (96, 216),",
    "    'mipmap-xxhdpi': (144, 324),",
    "    'mipmap-xxxhdpi': (192, 432),",
    '}',
    '',
    'for folder, (size, fg_size) in densities.items():',
    '    out_dir = os.path.join(res, folder)',
    '    os.makedirs(out_dir, exist_ok=True)',
    '    sq = icon.resize((size, size), Image.Resampling.LANCZOS)',
    "    sq.save(os.path.join(out_dir, 'ic_launcher.png'))",
    "    mask = Image.new('L', (size, size), 0)",
    '    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)',
    "    rnd = Image.new('RGBA', (size, size), (0, 0, 0, 0))",
    '    rnd.paste(sq, (0, 0), mask)',
    "    rnd.save(os.path.join(out_dir, 'ic_launcher_round.png'))",
    "    fg_canvas = Image.new('RGBA', (fg_size, fg_size), (0, 0, 0, 0))",
    '    inner = int(fg_size * 0.74)',
    '    fg_icon = icon.resize((inner, inner), Image.Resampling.LANCZOS)',
    '    fg_canvas.paste(fg_icon, ((fg_size - inner) // 2, (fg_size - inner) // 2), fg_icon)',
    "    fg_canvas.save(os.path.join(out_dir, 'ic_launcher_foreground.png'))",
    '',
    "values_dir = os.path.join(res, 'values')",
    'os.makedirs(values_dir, exist_ok=True)',
    "with open(os.path.join(values_dir, 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:",
    "    f.write('<?xml version=\"1.0\" encoding=\"utf-8\"?>\\n<resources>\\n    <color name=\"ic_launcher_background\">#041028</color>\\n</resources>\\n')",
    '',
    "anydpi_dir = os.path.join(res, 'mipmap-anydpi-v26')",
    'os.makedirs(anydpi_dir, exist_ok=True)',
    'adaptive_xml = (',
    "    '<?xml version=\"1.0\" encoding=\"utf-8\"?>\\n'",
    "    '<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\\n'",
    "    '    <background android:drawable=\"@color/ic_launcher_background\" />\\n'",
    "    '    <foreground android:drawable=\"@mipmap/ic_launcher_foreground\" />\\n'",
    "    '</adaptive-icon>\\n'",
    ')',
    "for xml_name in ('ic_launcher.xml', 'ic_launcher_round.xml'):",
    "    with open(os.path.join(anydpi_dir, xml_name), 'w', encoding='utf-8') as f:",
    '        f.write(adaptive_xml)',
    '',
    "ref_texts = ''",
    "manifest_path = os.path.join('cap-build', 'android', 'app', 'src', 'main', 'AndroidManifest.xml')",
    'if os.path.exists(manifest_path):',
    "    with open(manifest_path, 'r', encoding='utf-8', errors='ignore') as mf:",
    '        ref_texts += mf.read()',
    "for vf in glob.glob(os.path.join(res, 'values*', '*.xml')):",
    "    with open(vf, 'r', encoding='utf-8', errors='ignore') as f:",
    '        ref_texts += f.read()',
    '',
    'for old_xml in (',
    "    os.path.join(res, 'drawable-v24', 'ic_launcher_foreground.xml'),",
    "    os.path.join(res, 'drawable', 'ic_launcher_foreground.xml'),",
    "    os.path.join(res, 'drawable', 'ic_launcher_background.xml'),",
    '):',
    '    stem = os.path.splitext(os.path.basename(old_xml))[0]',
    "    if os.path.exists(old_xml) and f'@drawable/{stem}' not in ref_texts:",
    '        os.remove(old_xml)',
    "        print('Removed default template drawable:', old_xml)",
    '',
    'splash_count = 0',
    "for sp in glob.glob(os.path.join(res, 'drawable*', 'splash.png')):",
    '    with Image.open(sp) as old_sp:',
    '        w, h = old_sp.size',
    "    canvas = Image.new('RGBA', (w, h), bg_color)",
    '    logo_size = int(min(w, h) * 0.34)',
    '    if logo_size > 16:',
    '        sp_icon = icon.resize((logo_size, logo_size), Image.Resampling.LANCZOS)',
    '        canvas.paste(sp_icon, ((w - logo_size) // 2, (h - logo_size) // 2), sp_icon)',
    "    canvas.convert('RGB').save(sp)",
    '    splash_count += 1',
    '',
    "print(f'Generated {len(densities)} mipmap densities, adaptive XML & {splash_count} splash screens cleanly!')"
  ].join('\n');

  const pyPath = path.join(CAP_DIR, 'make_icons.py');
  fs.writeFileSync(pyPath, pyScript + '\n', 'utf8');

  const res = spawnSync('python3', [pyPath], { stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`Icon generation script failed with exit code ${res.status}`);
  }
}

if (mode === 'stage') {
  stageWebBundle();
} else if (mode === 'patch') {
  patchManifest();
  writeMainActivity();
  patchGradle();
  generateIcons();
} else {
  throw new Error('Usage: node capacitor-app/prepare-android.mjs <stage|patch>');
}
