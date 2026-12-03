// ---------------------------------------------------------------------------
// Governor regression test — no browser needed.
//
//   node tools/perfcheck.mjs
//
// Drives src/perf.js with synthetic frame times against a stub renderer and a
// stub DOM, and asserts the control loop behaves: it walks down under load,
// never climbs back above a setting that already failed, ignores a single
// enormous outlier, and does nothing at all in manual mode.
//
// This is the part of the perf work that a screenshot cannot check, and the
// part most likely to regress into an oscillation nobody notices until a phone
// spends a whole match flipping between two quality levels.
// ---------------------------------------------------------------------------

// --- minimal DOM stubs (perf.js only builds one button and reads a few fields)
const noop = () => {};
const makeEl = () => ({
  style: { cssText: '', setProperty: noop },
  classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
  append: noop, appendChild: noop, addEventListener: noop,
  set textContent(v) { this._t = v; }, get textContent() { return this._t; },
  set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; },
  dataset: {},
});
globalThis.document = {
  hidden: false,
  createElement: makeEl,
  getElementById: () => makeEl(),
  body: makeEl(),
  head: makeEl(),
};
globalThis.window = {
  devicePixelRatio: 2,
  innerWidth: 1440, innerHeight: 900,
  matchMedia: () => ({ matches: false }),
  addEventListener: noop,
};

const { createPerf, TIERS, TIER_ORDER } = await import('../src/perf.js');

function stubRenderer() {
  let pr = 1;
  const spots = [0, 1, 2, 3].map(() => ({
    castShadow: false,
    shadow: { mapSize: { x: 0, y: 0, set(a, b) { this.x = a; this.y = b; } }, map: null },
  }));
  return {
    getPixelRatio: () => pr,
    setPixelRatio: (v) => { pr = v; },
    shadowMap: { autoUpdate: true, needsUpdate: false },
    spots,
  };
}

const params = new URLSearchParams();
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'}  ${msg}`); if (!cond) failures++; };

function make(q = '') {
  const renderer = stubRenderer();
  const perf = createPerf({ renderer, params: new URLSearchParams(q) });
  const applied = [];
  perf.attach({
    lighting: { spots: renderer.spots },
    postfx: { setQuality: (s) => applied.push(s) },
    onResize: noop,
  });
  return { perf, renderer, applied };
}

const feed = (perf, ms, frames) => { for (let i = 0; i < frames; i++) perf.frame(ms); };

// 1. Sustained slowness must reach the floor.
{
  const { perf, renderer } = make();
  feed(perf, 45, 400);                       // ~22 fps for 18 s of wall clock
  const st = perf.state();
  ok(st.tier === 'low', `sustained 45 ms frames drop to LEVE (got ${st.tier})`);
  ok(st.scale <= TIERS.low.minScale + 0.001,
    `render scale bottoms out at ${TIERS.low.minScale} (got ${st.scale})`);
  ok(renderer.getPixelRatio() <= TIERS.low.dprCap * TIERS.low.minScale + 0.001,
    `pixel ratio follows the scale (got ${renderer.getPixelRatio().toFixed(2)})`);
  ok(renderer.spots.filter((s) => s.castShadow).length === 1,
    'one shadow caster survives at LEVE');
  ok(renderer.shadowMap.autoUpdate === false, 'shadow refresh is handed to the governor');
}

// 2. A ceiling is remembered: recovery may not climb past what already failed.
{
  const { perf } = make();
  feed(perf, 45, 400);
  const floor = perf.state();
  feed(perf, 8, 2000);                       // suddenly fast: 120 Hz display
  const st = perf.state();
  ok(TIER_ORDER.indexOf(st.tier) <= TIER_ORDER.indexOf(floor.ceilingTier),
    `recovery stays at or below the ceiling (${st.tier} <= ${floor.ceilingTier})`);
  ok(st.scale <= floor.ceilingScale + 0.001, 'scale never exceeds the remembered ceiling');
}

// 3. One enormous frame (tab switch) is not a verdict.
{
  const { perf } = make();
  feed(perf, 16.7, 60);
  const before = perf.state();
  perf.frame(4000);
  feed(perf, 16.7, 30);
  const after = perf.state();
  ok(after.tier === before.tier && after.scale === before.scale,
    'a single 4 s outlier does not degrade quality');
}

// 4. Manual mode never adapts.
{
  const { perf } = make('q=ultra');
  feed(perf, 90, 600);
  const st = perf.state();
  ok(st.mode === 'manual' && st.tier === 'ultra' && st.scale === 1,
    'q=ultra pins the tier no matter how slow the frames are');
}

// 5. A healthy 60 Hz machine keeps the tier it started on.
{
  const { perf } = make();
  feed(perf, 16.7, 900);
  const st = perf.state();
  ok(st.tier === 'high' && st.scale === 1, `60 fps stays on ALTO at full scale (got ${st.tier} ${st.scale})`);
}

// 6. Shadow and pose cadence follow the tier.
{
  const { perf } = make('q=low');
  let shadows = 0, poses = 0;
  for (let i = 0; i < 60; i++) { if (perf.shadowDue(1 / 60)) shadows++; if (perf.poseDue(1 / 60)) poses++; }
  ok(shadows >= 12 && shadows <= 18, `LEVE refreshes shadows ~15 Hz (got ${shadows}/s)`);
  ok(poses >= 27 && poses <= 33, `LEVE poses ~30 Hz (got ${poses}/s)`);
  const ultra = make('q=ultra').perf;
  let up = 0;
  for (let i = 0; i < 60; i++) if (ultra.poseDue(1 / 60)) up++;
  ok(up === 60, 'ULTRA poses every frame');
}

console.log(failures ? `\n${failures} FAILED` : '\nall governor checks passed');
process.exit(failures ? 1 : 0);
