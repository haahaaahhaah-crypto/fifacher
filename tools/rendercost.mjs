// ---------------------------------------------------------------------------
// True render cost, and where it goes.
//
//   node tools/rendercost.mjs [width] [height] [quality]
//
// Two things this gets right that a naive timer does not:
//
//  1. gl.finish() does NOT block under ANGLE/SwiftShader — it returns as soon as
//     the commands are queued, so it measures submission (~5 ms) and calls a
//     2-second frame fast. A 1×1 gl.readPixels() forces the pipeline to drain,
//     which is the only honest software-rendering measurement.
//  2. A single number tells you nothing about what to fix. Each variant turns
//     one subsystem off and re-times, so the output is a ranked list of costs
//     rather than a guess. On this scene the crowd dominates and post-processing
//     barely registers — the opposite of what the frame graph suggests.
//
// Absolute milliseconds under SwiftShader are meaningless for a phone; the
// RATIOS between variants are what carry over.
// ---------------------------------------------------------------------------
import { launch, NAV_TIMEOUT } from './browser.mjs';

const W = parseInt(process.argv[2] || '640', 10);
const H = parseInt(process.argv[3] || '360', 10);
const Q = process.argv[4] || 'high';

const b = await launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--mute-audio', `--window-size=${W},${H}`],
});
try {
  const page = await b.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await page.goto(`http://localhost:8017/index.html?cam=broadcast&t=8&seed=7&live=1&perf=0&q=${Q}`, {
    waitUntil: 'networkidle0', timeout: NAV_TIMEOUT,
  });
  await page.waitForFunction('window.__SHOT_READY === true', { timeout: NAV_TIMEOUT });

  const r = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    const gl = canvas.getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const { renderer, scene, rig, postfx, THREE } = window.__APP;
    const px = new Uint8Array(4);

    renderer.setPixelRatio(1);
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    // info.render is cleared on every render() call, and the composer's last
    // call is a fullscreen quad — so accumulate across the whole frame instead
    // of reading whatever the final pass happened to draw.
    renderer.info.autoReset = false;
    const draw = () => {
      renderer.info.reset();
      renderer.shadowMap.needsUpdate = true;
      if (postfx && postfx.composer) postfx.composer.render();
      else renderer.render(scene, rig.camera);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);   // drain
    };
    const time = (n = 3) => {
      draw();                                  // warm up shaders/caches
      const t = [];
      for (let i = 0; i < n; i++) {
        const t0 = performance.now();
        draw();
        t.push(performance.now() - t0);
      }
      t.sort((a, b) => a - b);
      return +t[t.length >> 1].toFixed(0);
    };
    const eachMat = (fn) => scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) fn(m);
    });

    const crowd = scene.getObjectByName('crowd');
    const rows = [];
    const base = time();
    const info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
    const tier = window.__APP.perf.settings();
    rows.push(['baseline', base]);

    // shadow filter cost
    const st = renderer.shadowMap.type;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    eachMat((m) => { m.needsUpdate = true; });
    rows.push(['PCF shadows (4 taps)', time()]);
    renderer.shadowMap.type = THREE.BasicShadowMap;
    eachMat((m) => { m.needsUpdate = true; });
    rows.push(['basic shadows (1 tap)', time()]);
    renderer.shadowMap.enabled = false;
    eachMat((m) => { m.needsUpdate = true; });
    rows.push(['shadows OFF', time()]);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = st;
    eachMat((m) => { m.needsUpdate = true; });

    // post-processing
    const gu = postfx && postfx.gradePass && postfx.gradePass.material.uniforms;
    const dof0 = gu ? gu.uDof.value : 0;
    if (gu) { gu.uDof.value = 0; rows.push(['dof OFF', time()]); }
    if (postfx && postfx.bloomPass) {
      postfx.bloomPass.enabled = false;
      rows.push(['dof+bloom OFF', time()]);
      postfx.bloomPass.enabled = true;
    }
    if (gu) gu.uDof.value = dof0;

    // the bowl
    if (crowd) {
      crowd.visible = false;
      rows.push(['crowd hidden', time()]);
      crowd.visible = true;
    }

    // resolution
    renderer.setPixelRatio(0.5);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (postfx && postfx.resize) postfx.resize(window.innerWidth, window.innerHeight);
    rows.push(['pixelRatio 0.5', time()]);
    renderer.setPixelRatio(1);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (postfx && postfx.resize) postfx.resize(window.innerWidth, window.innerHeight);

    return {
      gpu: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?',
      tier: `${tier.label} (rows3D ${tier.rows3D}, fanStride ${tier.fanStride}, aniso ${tier.aniso})`,
      size: `${canvas.width}×${canvas.height}`,
      drawCalls: info.calls, triangles: info.tris,
      crowdMeshes: crowd ? crowd.children.length : 0,
      rows,
    };
  });

  const base = r.rows[0][1];
  console.log(`${r.gpu}  ${r.size}  ·  ${r.drawCalls} calls  ${r.triangles.toLocaleString()} tris`);
  console.log(`tier: ${r.tier}`);
  console.log(`crowd draw calls: ${r.crowdMeshes}`);
  for (const [name, ms] of r.rows) {
    const pct = Math.round(((ms - base) / base) * 100);
    console.log(`${name.padEnd(24)} ${String(ms).padStart(6)} ms  ${pct === 0 ? '' : (pct > 0 ? '+' : '') + pct + '%'}`);
  }
} finally {
  await b.close();
}
