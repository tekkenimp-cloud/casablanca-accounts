#!/usr/bin/env node
/**
 * One-command release script for Casablanca Accounts:
 * Usage: node scripts/release.mjs <newVersion> "<Arabic release notes>"
 * Example: node scripts/release.mjs 1.1.0 "تحسين سرعة التقارير وإضافة ميزات جديدة"
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const newVersion = process.argv[2];
const releaseNotes = process.argv[3] || `الإصدار ${newVersion} - تحسينات عامة واستقرار أعلى.`;

if (!newVersion || !/^\d+\.\d+\.\d+$/.test(newVersion)) {
  console.error('Usage: node scripts/release.mjs <x.y.z> "<notes>"');
  process.exit(1);
}

const run = (cmd, opts = {}) => {
  console.log(`\n> ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: root, ...opts });
};

// 1. Bump package.json
const pkgPath = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.version = newVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

// 2. Bump src/config/version.ts
const versionTsPath = path.join(root, 'src', 'config', 'version.ts');
let versionTs = fs.readFileSync(versionTsPath, 'utf8');
versionTs = versionTs.replace(/export const APP_VERSION = '[^']+';/, `export const APP_VERSION = '${newVersion}';`);
fs.writeFileSync(versionTsPath, versionTs, 'utf8');

// 3. Bump android/app/build.gradle (versionCode + 1, versionName = newVersion)
const gradlePath = path.join(root, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+(\d+)/, (_, n) => `versionCode ${Number(n) + 1}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "${newVersion}"`);
  fs.writeFileSync(gradlePath, gradle, 'utf8');
}

// 4. Build Web + PWA
run('npm run build');

// 5. Sync Capacitor & Build Signed Release APK
run('npx cap sync android');
const gradlew = process.platform === 'win32' ? 'gradlew.bat' : './gradlew';
run(`${gradlew} assembleRelease`, { cwd: path.join(root, 'android') });

const apkSrc = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const apkOut = path.join(root, `casablanca-accounts-v${newVersion}.apk`);
fs.copyFileSync(apkSrc, apkOut);

// 6. Deploy updated PWA to Cloudflare Pages
run('npx wrangler pages deploy dist --project-name=casablanca-accounts');

// 7. Commit version bump, tag & publish GitHub Release with APK attached
run('git add package.json src/config/version.ts android/app/build.gradle');
run(`git commit -m "chore(release): v${newVersion}"`);
run('git push');
run(`gh release create v${newVersion} "${apkOut}" --title "كازا بلانكا v${newVersion}" --notes "${releaseNotes.replace(/"/g, '\\"')}"`);

console.log(`\nRelease v${newVersion} published successfully!`);
