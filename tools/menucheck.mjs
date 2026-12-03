// ---------------------------------------------------------------------------
// Hub + settings regression test.
//
//   node tools/menucheck.mjs
//
// The menu is the only screen that can pause the match, and the crowd switch is
// the single biggest performance lever a phone has. Both are easy to break
// silently: a settings write that never reaches the scene still looks right in
// the panel. This drives the real UI in a browser and asserts the world moves.
// ---------------------------------------------------------------------------
import { launch, NAV_TIMEOUT } from './browser.mjs';

let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${msg}`);
  if (!cond) fails++;
};

const browser = await launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--mute-audio', '--window-size=1024,600'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width: 1024, height: 600, deviceScaleFactor: 1 });

  // No ?t= — this is the real, non-capture load path, menu and all.
  await page.goto('http://localhost:8017/index.html', {
    waitUntil: 'networkidle0', timeout: NAV_TIMEOUT,
  });
  await page.waitForSelector('.xf.on', { timeout: NAV_TIMEOUT });
  await new Promise((r) => setTimeout(r, 2500));

  const boot = await page.evaluate(() => ({
    blocks: window.__APP.menu.blocksSim,
    clock: window.__APP.match.state.clockSec,
    crowd: window.__APP.crowd.group.visible,
    crests: document.querySelectorAll('.xf-fixture svg').length,
    bugCrests: document.querySelectorAll('.fh-crest-drop svg').length,
  }));
  ok(boot.blocks, 'the hub holds the match at the kickoff');
  ok(boot.clock === 0, `clock has not run while the hub is up (${boot.clock})`);
  ok(boot.crests >= 2, `both clubs carry an XFC shield in the hub (${boot.crests})`);
  ok(boot.bugCrests >= 2, `the score bug uses the same shields (${boot.bugCrests})`);

  // settings from the hub
  await page.click('.xf-top [data-act="settings"]');
  await page.waitForSelector('.xf-set.on', { timeout: NAV_TIMEOUT });
  await page.click('[data-toggle="crowd"]');
  await page.click('[data-q="medium"]');
  await new Promise((r) => setTimeout(r, 900));

  const changed = await page.evaluate(() => ({
    crowd: window.__APP.crowd.group.visible,
    tier: window.__APP.perf.tier,
    mode: window.__APP.perf.mode,
    saved: JSON.parse(localStorage.getItem('xfc.settings.v1') || '{}'),
  }));
  ok(changed.crowd === false, 'the crowd switch actually hides the bowl');
  ok(changed.tier === 'medium', `quality pin reaches the governor (${changed.tier})`);
  ok(changed.mode === 'manual', 'pinning a tier leaves auto mode');
  ok(changed.saved.crowd === false && changed.saved.quality === 'medium',
    'both choices are persisted');

  // resume
  await page.click('.xf-set-foot [data-act="resume"]');
  await new Promise((r) => setTimeout(r, 3000));
  const resumed = await page.evaluate(() => ({
    blocks: window.__APP.menu.blocksSim,
    open: document.querySelector('.xf').classList.contains('on'),
    crowd: window.__APP.crowd.group.visible,
  }));
  ok(!resumed.blocks && !resumed.open, '"Voltar ao jogo" closes both surfaces');
  ok(resumed.crowd === false, 'the crowd stays off during play');

  // the gear works mid-match, and Escape closes it
  await page.click('.xf-fab[title="Ajustes"]');
  await page.waitForSelector('.xf-set.on', { timeout: NAV_TIMEOUT });
  const paused = await page.evaluate(() => window.__APP.menu.blocksSim);
  ok(paused, 'settings during a match pause it');
  await page.keyboard.press('Escape');
  await new Promise((r) => setTimeout(r, 500));
  const afterEsc = await page.evaluate(() => window.__APP.menu.blocksSim);
  ok(!afterEsc, 'Escape leaves settings and resumes');

  // put it back the way it ships
  await page.evaluate(() => {
    window.__APP.settings.set('crowd', true);
    window.__APP.settings.set('quality', 'auto');
  });
  await new Promise((r) => setTimeout(r, 400));
  const restored = await page.evaluate(() => ({
    crowd: window.__APP.crowd.group.visible, mode: window.__APP.perf.mode,
  }));
  ok(restored.crowd === true, 'turning the crowd back on restores the bowl');
  ok(restored.mode === 'auto', 'AUTO hands control back to the governor');

  ok(errors.length === 0, `no page errors (${errors.length})${errors.length ? ': ' + errors[0] : ''}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nall menu checks passed');
process.exit(fails ? 1 : 0);
