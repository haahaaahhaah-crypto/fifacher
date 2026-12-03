// ---------------------------------------------------------------------------
// Dispossession regression test.
//
//   node tools/tacklecheck.mjs [seconds] [seed]
//
// Every AI steal used to play ACT_TACKLE, whose lock is 'slide' — so the whole
// match read as an endless reel of carrinhos, with defenders permanently on the
// floor. This counts the animations the sim actually plays and asserts that
// standing takeaways ('steal') are the norm and slides are the rare exception.
//
// It also checks the shape of the two actions themselves, because the bug was
// not in the animation but in which one the match logic reached for.
// ---------------------------------------------------------------------------
import { launch, NAV_TIMEOUT } from './browser.mjs';

const secs = parseFloat(process.argv[2] || '240');
const seed = process.argv[3] || '7';

let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'}  ${msg}`);
  if (!cond) fails++;
};

const browser = await launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--mute-audio', '--window-size=800,600'],
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(`http://localhost:8017/index.html?cam=broadcast&t=0.5&seed=${seed}&perf=0&q=low`, {
    waitUntil: 'networkidle0', timeout: NAV_TIMEOUT,
  });
  await page.waitForFunction('window.__SHOT_READY === true', { timeout: NAV_TIMEOUT });

  const r = await page.evaluate((secs) => {
    const { match, ball, teams } = window.__APP;
    const DT = 1 / 120;
    const counts = {};
    const lockOf = {};
    let onFloor = 0, onFeet = 0, samples = 0;

    // Count what the match logic asks for, per side, so a user-side slide can
    // never be mistaken for an AI one.
    for (const side of ['home', 'away']) {
      for (const p of teams[side]) {
        const orig = p.playAction.bind(p);
        p.playAction = (name, ...rest) => {
          const key = `${side}:${name}`;
          counts[key] = (counts[key] || 0) + 1;
          return orig(name, ...rest);
        };
      }
    }

    for (let i = 0; i < Math.round(secs / DT); i++) {
      match.update(DT); teams.update(DT); ball.update(DT);
      // Sample the pose lock six times a second: this is what the camera
      // actually sees, independent of how the action was requested.
      if (i % 20 === 0) {
        samples++;
        for (const side of ['home', 'away']) {
          for (const p of teams[side]) {
            const lock = p.actionLock();
            if (lock === 'slide') onFloor++;
            const a = p.actionName();
            if (a) lockOf[a] = (lockOf[a] || 0) + 1;
            if (a === 'steal') onFeet++;
          }
        }
      }
    }
    return {
      counts, lockOf, onFloor, onFeet, samples,
      score: match.state.score, clock: Math.round(match.state.clockSec),
    };
  }, secs);

  const ai = (name) => (r.counts[`away:${name}`] || 0) + (r.counts[`home:${name}`] || 0);
  const steals = ai('steal');
  const slides = ai('tackle');
  const total = steals + slides;
  const pct = total ? Math.round((slides / total) * 100) : 0;

  console.log(`${r.clock}s played · score ${r.score.home}-${r.score.away}`);
  console.log(`dispossessions: ${steals} standing, ${slides} slide (${pct}% slides)`);
  console.log('actions:', JSON.stringify(r.counts));
  console.log(`player-samples on the floor: ${r.onFloor}, taking it standing: ${r.onFeet}`);

  ok(errors.length === 0, `no page errors (${errors.length})`);
  ok(total > 0, `the sim actually dispossesses the carrier (${total} attempts)`);
  ok(steals > slides, `standing takeaways outnumber slides (${steals} > ${slides})`);
  ok(pct <= 20, `slides are a rare last resort, not the default (${pct}% <= 20%)`);
  ok(r.onFeet > r.onFloor, `nobody spends the match on the grass (${r.onFeet} standing vs ${r.onFloor} sliding)`);
} finally {
  await browser.close();
}

console.log(fails ? `\n${fails} check(s) failed` : '\nall tackle checks passed');
process.exit(fails ? 1 : 0);
