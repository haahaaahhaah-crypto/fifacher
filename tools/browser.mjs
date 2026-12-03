// ---------------------------------------------------------------------------
// Shared headless-browser launcher for the tools.
//
// The tools used to hardcode the macOS Chrome path, which meant none of them
// ran anywhere else. Resolution order:
//   1. CHROME_PATH env var (any platform)
//   2. the macOS bundle, if present
//   3. chromium / google-chrome on PATH
//   4. @sparticuz/chromium, if it is installed — a self-contained build that
//      works in a bare container. Its shared libraries are unpacked next to it
//      and LD_LIBRARY_PATH is pointed at them, which is what makes it run on a
//      distro that has no NSS/X libraries at all.
//
//   npm i -D @sparticuz/chromium puppeteer-core
//   node tools/simcheck.js 180 7
// ---------------------------------------------------------------------------

import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const LINUX = ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable', '/snap/bin/chromium'];

let cached = null;

export async function chromePath() {
  if (cached) return cached;
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    cached = { exe: process.env.CHROME_PATH, args: [] };
    return cached;
  }
  if (existsSync(MAC)) { cached = { exe: MAC, args: [] }; return cached; }
  for (const p of LINUX) if (existsSync(p)) { cached = { exe: p, args: ['--no-sandbox'] }; return cached; }
  try {
    const mod = await import('@sparticuz/chromium');
    const chromium = mod.default || mod;
    // The packaged build ships the NSS/expat libraries it needs but only
    // unpacks them when it thinks it is on Lambda. Unpack them ourselves.
    try {
      const lfs = require('@sparticuz/chromium/build/lambdafs.js');
      const lambdafs = lfs.default || lfs;
      const bin = require.resolve('@sparticuz/chromium/build/lambdafs.js')
        .replace(/build[/\\]lambdafs\.js$/, 'bin');
      for (const tar of ['al2023.tar.br', 'al2.tar.br']) {
        try { await lambdafs.inflate(`${bin}/${tar}`); } catch (e) { /* optional */ }
      }
      const libs = ['/tmp/al2023/lib', '/tmp/al2/lib', '/tmp'];
      process.env.LD_LIBRARY_PATH = [...libs, process.env.LD_LIBRARY_PATH || '']
        .filter(Boolean).join(':');
      process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || '/tmp/fonts';
    } catch (e) { /* a normal chromium build needs none of this */ }
    cached = { exe: await chromium.executablePath(), args: chromium.args };
    return cached;
  } catch (e) {
    throw new Error('No Chrome found. Set CHROME_PATH, install chromium, or ' +
      '`npm i -D @sparticuz/chromium`.');
  }
}

/** puppeteer.launch with a resolved executable and the platform's own args. */
export async function launch(opts = {}) {
  const { exe, args } = await chromePath();
  return puppeteer.launch({
    ...opts,
    executablePath: exe,
    args: [...new Set([...args, '--enable-unsafe-swiftshader', '--mute-audio',
      '--disable-dev-shm-usage', ...(opts.args || [])])],
  });
}

/**
 * Navigation budget. A software rasteriser (SwiftShader, which is what a bare
 * container gets) needs a minute or more just to compile the scene's shader
 * programs, so the old 60 s cap failed on machines that were perfectly healthy.
 * Override with FIFAcher_TIMEOUT.
 */
export const NAV_TIMEOUT = parseInt(process.env.FIFACHER_TIMEOUT || '180000', 10);

/** The base URL the tools talk to; override with FIFAcher_URL. */
export const BASE = process.env.FIFACHER_URL || 'http://localhost:8017/index.html';
