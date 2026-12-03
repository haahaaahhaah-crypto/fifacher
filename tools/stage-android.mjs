// ---------------------------------------------------------------------------
// Stage the web build into the Android project's assets.
//
//   node tools/stage-android.mjs
//
// The game is not duplicated in git: android/app/src/main/assets/www is
// generated from the same files the browser serves, so the APK can never drift
// from the web build. CI runs this before Gradle; Android Studio users run it
// once (and again after editing src/).
// ---------------------------------------------------------------------------

import { cpSync, mkdirSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dest = join(root, 'android', 'app', 'src', 'main', 'assets', 'www');

const FILES = ['index.html', 'manifest.webmanifest', 'icon.svg', 'favicon-32.png'];
const DIRS = ['src', 'vendor', 'icons'];

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });

for (const f of FILES) {
  const src = join(root, f);
  if (existsSync(src)) cpSync(src, join(dest, f));
  else console.warn(`missing ${f}`);
}
for (const d of DIRS) {
  const src = join(root, d);
  if (existsSync(src)) cpSync(src, join(dest, d), { recursive: true });
  else console.warn(`missing ${d}/`);
}

let count = 0, bytes = 0;
const walk = (p) => {
  for (const e of readdirSync(p)) {
    const full = join(p, e);
    if (statSync(full).isDirectory()) walk(full);
    else { count++; bytes += statSync(full).size; }
  }
};
walk(dest);
console.log(`staged ${count} files, ${(bytes / 1048576).toFixed(1)} MB → android/app/src/main/assets/www`);
