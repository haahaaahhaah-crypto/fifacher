// Verifies that keyboard input actually drives the controlled player.
// usage: node tools/inputcheck.js
import { launch, NAV_TIMEOUT } from './browser.mjs';

const browser = await launch({
   headless: true,
  args: ['--enable-unsafe-swiftshader', '--mute-audio', '--window-size=900,600'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8017/index.html?cam=broadcast&t=6&seed=7&live=1',
    { waitUntil: 'networkidle0', timeout: NAV_TIMEOUT });
  await page.waitForFunction('window.__SHOT_READY === true', { timeout: NAV_TIMEOUT });

  const before = await page.evaluate(() => {
    const m = window.__APP.match;
    const p = m.controlledPlayer;
    return {
      hasControlled: !!p,
      id: p && p.id, number: p && p.number, team: p && p.team,
      pos: p && { x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2) },
    };
  });

  // Hold "D" (screen-right). A second of real time is plenty on a GPU, but a
  // software rasteriser may not present a single frame in that window — raise
  // it with FIFAcher_HOLD_MS when measuring on one.
  const hold = parseInt(process.env.FIFACHER_HOLD_MS || '1000', 10);
  await page.focus('body');
  await page.keyboard.down('KeyD');
  await new Promise((r) => setTimeout(r, hold));
  const during = await page.evaluate(() => {
    const m = window.__APP.match;
    const p = m.controlledPlayer;
    return {
      id: p && p.id,
      pos: p && { x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2) },
      speed: p && +Math.hypot(p.vel.x, p.vel.z).toFixed(2),
    };
  });
  await page.keyboard.up('KeyD');

  // Same player still selected? Did it move along −X (screen-right)?
  const moved = before.pos && during.pos
    ? { dx: +(during.pos.x - before.pos.x).toFixed(2), dz: +(during.pos.z - before.pos.z).toFixed(2) }
    : null;

  console.log(JSON.stringify({
    errors: errors.slice(0, 3),
    before, during, movedWhileHoldingD: moved,
    sameControlledPlayer: before.id === during.id,
  }, null, 2));
} finally {
  await browser.close();
}
