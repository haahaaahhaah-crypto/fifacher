// ---------------------------------------------------------------------------
// Performance governor.
//
// The broadcast pipeline is expensive by design: an HDR+MSAA scene buffer, a
// bloom chain, a depth-of-field gather, SMAA and three 3072² floodlight shadow
// maps. On a laptop GPU that is a comfortable 60 fps; on a phone, an integrated
// GPU or a software rasterizer it is a slideshow. Nothing about the *look*
// needs all of it at once, so the cost is spread over four named tiers and a
// closed-loop controller that keeps the frame inside budget.
//
// Two levers, in order of preference:
//   1. RENDER SCALE — fewer pixels, same effects. Quadratic saving, and at
//      broadcast distance a 0.8 scale is almost invisible because SMAA and the
//      lens pass hide the resample. This is always tried first.
//   2. TIER — fewer shadow casters, smaller shadow maps, cheaper MSAA, fewer
//      DoF taps, half-resolution bloom. Only touched when scale is bottomed out.
//
// Upgrades are probationary: a tier/scale that already missed budget is
// remembered as a ceiling and never retried in the same session, which is what
// stops the controller from oscillating between two settings forever.
//
// Everything here is display-side. The simulation is untouched, so `?t=`
// screenshots stay deterministic at every tier.
// ---------------------------------------------------------------------------

import { clamp } from './util.js';

export const TIER_ORDER = ['low', 'medium', 'high', 'ultra'];

// rows3D / poseHz are read at build time or by the loop; the rest are applied
// live through attach(). `ultra` is the original, uncompromised pipeline.
export const TIERS = {
  low: {
    label: 'LEVE', dprCap: 1.0, minScale: 0.50,
    msaa: 0, shadowCasters: 1, shadowMap: 512, shadowHz: 12,
    dofTaps: 0, smaa: false, bloomScale: 0.30,
    // Body tessellation is NOT a frame-time lever here: halving it took the
    // low tier from 876k to 495k triangles and moved the frame by 0.4% (noise),
    // because the bowl is fill-bound, not vertex-bound. So the players keep
    // their detail even on LEVE — they are the thing you actually look at.
    rows3D: 0, fanStride: 3, aniso: 1, poseHz: 30, bodyDetail: 0.72,
  },
  medium: {
    label: 'MÉDIO', dprCap: 1.25, minScale: 0.55,
    msaa: 0, shadowCasters: 1, shadowMap: 1024, shadowHz: 24,
    dofTaps: 6, smaa: false, bloomScale: 0.45,
    rows3D: 1, fanStride: 2, aniso: 2, poseHz: 45, bodyDetail: 0.72,
  },
  high: {
    label: 'ALTO', dprCap: 1.5, minScale: 0.65,
    msaa: 2, shadowCasters: 2, shadowMap: 1536, shadowHz: 30,
    dofTaps: 8, smaa: false, bloomScale: 0.5,
    rows3D: 3, fanStride: 1, aniso: 4, poseHz: 60, bodyDetail: 1.0,
  },
  ultra: {
    label: 'ULTRA', dprCap: 2.0, minScale: 0.75,
    msaa: 4, shadowCasters: 3, shadowMap: 3072, shadowHz: 60,
    dofTaps: 12, smaa: true, bloomScale: 1.0,
    rows3D: 6, fanStride: 1, aniso: 8, poseHz: 120, bodyDetail: 1.0,
  },
};

// Shadow heads in the order they are worth keeping. The TV camera sits on −Z,
// so the two far-side masts (+Z) throw their shadows toward the lens and are
// the ones that read on screen; the near-side head is the first to go.
const CASTER_PRIORITY = [2, 3, 0];

const FRAME_BUDGET = 1000 / 60;

/** Coarse pointer + small viewport => phone/tablet. */
export function detectMobile() {
  try {
    return window.matchMedia('(pointer: coarse)').matches &&
      Math.min(window.innerWidth, window.innerHeight) < 900;
  } catch (e) { return false; }
}

export function createPerf({ renderer, params }) {
  const isMobile = detectMobile();
  // `quality` is the original two-value flag and still works; `q` is the new
  // four-tier one and wins when both are present.
  const qParam = (params.get('q') || params.get('quality') || '').toLowerCase();
  const explicit = TIER_ORDER.includes(qParam) ? qParam : null;
  // Start in the middle and let the controller climb: a machine that can
  // afford ULTRA reaches it in a few seconds, and one that cannot never has to
  // sit through a slideshow first to find out.
  const startTier = explicit || (isMobile ? 'low' : 'medium');

  let mode = explicit ? 'manual' : 'auto';
  let tier = startTier;
  let scale = 1.0;
  // Best (tier, scale) known to fit. Starts optimistic; the controller walks it
  // down on the first misses and never climbs back above it.
  let ceilingTier = explicit ? tier : 'ultra';
  let ceilingScale = 1.0;

  let deps = null;
  let ema = FRAME_BUDGET;
  let worst = FRAME_BUDGET;
  let evalAcc = 0;
  let goodAcc = 0;
  let probation = 0;      // seconds left before an upgrade may be attempted
  let warmup = 12;        // frames ignored while programs compile and caches fill
  let prevOutlier = false;
  let shadowAcc = 0;
  let poseAcc = 0;
  // Headless capture mode gets a clean frame: no chip over the screenshot.
  const capturing = params.has('t') && params.get('live') !== '1';
  let visible = params.get('perf') !== '0' && !capturing;
  let fps = 0;
  let fpsAcc = 0;
  let fpsFrames = 0;

  const settings = () => TIERS[tier];

  // --- DOM chip -------------------------------------------------------------
  // Top-right: the score bug owns the top-left, the goal banner the bottom-left
  // and the control hint the bottom-right.
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'perf-chip';
  chip.title = 'Qualidade gráfica — clique para alternar (P esconde)';
  chip.style.cssText = [
    'position:absolute', 'top:26px', 'right:26px', 'pointer-events:auto',
    'display:flex', 'align-items:center', 'gap:7px',
    'padding:6px 10px', 'border-radius:7px', 'cursor:pointer',
    'border:1px solid rgba(255,255,255,.12)', 'background:rgba(10,13,20,.62)',
    'backdrop-filter:blur(6px)', '-webkit-backdrop-filter:blur(6px)',
    'color:#dfe6f2', 'font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace',
    'letter-spacing:.06em', 'text-transform:uppercase', 'user-select:none',
    'transition:opacity .2s, border-color .2s', 'opacity:.72',
  ].join(';');
  const dot = document.createElement('i');
  dot.style.cssText = 'width:6px;height:6px;border-radius:3px;background:#3fb950;display:block';
  const txt = document.createElement('span');
  txt.textContent = '—';
  chip.append(dot, txt);
  chip.addEventListener('click', () => cycle());
  chip.addEventListener('pointerenter', () => { chip.style.opacity = '1'; });
  chip.addEventListener('pointerleave', () => { chip.style.opacity = '.72'; });
  const host = document.getElementById('hud') || document.body;
  host.appendChild(chip);

  function paint() {
    if (!visible) { chip.style.display = 'none'; return; }
    chip.style.display = 'flex';
    const s = settings();
    const label = mode === 'auto' ? `AUTO ${s.label}` : s.label;
    const scaleTxt = scale < 0.995 ? ` ${Math.round(scale * 100)}%` : '';
    txt.textContent = `${fps ? Math.round(fps) : '--'} FPS · ${label}${scaleTxt}`;
    dot.style.background = fps >= 50 ? '#3fb950' : fps >= 34 ? '#e3b341' : '#f85149';
  }

  // --- applying settings ----------------------------------------------------
  function applyPixelRatio() {
    const s = settings();
    const base = Math.min(window.devicePixelRatio || 1, s.dprCap);
    const pr = Math.max(0.5, base * scale);
    if (Math.abs(renderer.getPixelRatio() - pr) > 0.001) renderer.setPixelRatio(pr);
    if (deps && deps.onResize) deps.onResize();
  }

  function applyShadows() {
    if (!deps || !deps.lighting) return;
    const s = settings();
    const spots = deps.lighting.spots || [];
    const keep = CASTER_PRIORITY.slice(0, s.shadowCasters);
    for (let i = 0; i < spots.length; i++) {
      const spot = spots[i];
      const wants = keep.includes(i);
      // Head 1 never owns a map (see lighting.js) — never promote it.
      const allowed = wants && (i !== 1);
      if (spot.castShadow !== allowed) spot.castShadow = allowed;
      if (!allowed) continue;
      if (spot.shadow.mapSize.x !== s.shadowMap) {
        spot.shadow.mapSize.set(s.shadowMap, s.shadowMap);
        if (spot.shadow.map) { spot.shadow.map.dispose(); spot.shadow.map = null; }
      }
    }
    renderer.shadowMap.needsUpdate = true;
  }

  function applyAll() {
    applyPixelRatio();
    applyShadows();
    if (deps && deps.postfx && deps.postfx.setQuality) {
      const s = settings();
      deps.postfx.setQuality({
        msaa: s.msaa, dofTaps: s.dofTaps, smaa: s.smaa, bloomScale: s.bloomScale,
      });
    }
    paint();
  }

  function setTier(next, { keepScale = false } = {}) {
    if (!TIERS[next]) return;
    if (next !== tier) { tier = next; if (!keepScale) scale = 1; }
    // Rebuilding a target or recompiling the lens shader costs a frame; do not
    // let the governor read that frame as a verdict on the new tier.
    warmup = 12;
    applyAll();
  }

  /** auto → ultra → high → medium → low → auto */
  function cycle() {
    if (mode === 'auto') { mode = 'manual'; setTier('ultra'); }
    else {
      const i = TIER_ORDER.indexOf(tier);
      if (i === 0) { mode = 'auto'; tier = ceilingTier; scale = ceilingScale; applyAll(); }
      else setTier(TIER_ORDER[i - 1]);
    }
    evalAcc = 0; goodAcc = 0; ema = FRAME_BUDGET; probation = 2;
    paint();
  }

  function setMode(next) {
    if (next === 'auto') { mode = 'auto'; tier = ceilingTier; scale = ceilingScale; }
    else if (TIERS[next]) { mode = 'manual'; tier = next; scale = 1; }
    applyAll();
  }

  // --- the loop -------------------------------------------------------------
  function degrade() {
    const s = settings();
    if (scale > s.minScale + 0.001) {
      scale = Math.max(s.minScale, +(scale - 0.12).toFixed(2));
      ceilingScale = Math.min(ceilingScale, scale);
      applyPixelRatio();
    } else {
      const i = TIER_ORDER.indexOf(tier);
      if (i > 0) {
        ceilingTier = TIER_ORDER[i - 1];
        ceilingScale = 1;
        setTier(ceilingTier);
      } else return false;
    }
    probation = 4;
    return true;
  }

  function upgrade() {
    // Climb back toward the ceiling one notch at a time; the ceiling itself is
    // only raised by a successful probation period.
    const s = settings();
    if (scale < ceilingScale - 0.001) {
      scale = Math.min(ceilingScale, +(scale + 0.1).toFixed(2));
      applyPixelRatio();
    } else {
      const i = TIER_ORDER.indexOf(tier);
      const ci = TIER_ORDER.indexOf(ceilingTier);
      if (i < ci) setTier(TIER_ORDER[i + 1]);
      else if (scale < 1 && ceilingScale >= 1) { scale = 1; applyPixelRatio(); }
      else return false;
    }
    probation = 6;
    return true;
  }

  /**
   * Feed one rendered frame. Returns nothing; the governor decides on its own
   * cadence so a single slow frame (a goal banner, a shader compile) cannot
   * drop the whole scene to LEVE.
   */
  function frame(dtMs) {
    if (!(dtMs > 0)) return;
    // A tab switch or a window drag produces ONE enormous delta and must not
    // be read as a verdict. Sustained slowness produces many, and absolutely
    // must be: a device stuck at 4 fps is exactly what the governor exists for.
    // So the first outlier is dropped, and every one after it counts.
    if (dtMs > 250) {
      if (!prevOutlier) { prevOutlier = true; return; }
      dtMs = 250;
    } else {
      prevOutlier = false;
    }
    if (document.hidden) return;
    if (warmup > 0) { warmup--; ema = FRAME_BUDGET; return; }
    const ms = clamp(dtMs, 1, 500);
    ema += (ms - ema) * 0.12;
    worst = Math.max(worst * 0.94, ms);
    fpsAcc += ms; fpsFrames++;
    if (fpsAcc >= 500) { fps = 1000 / (fpsAcc / fpsFrames); fpsAcc = 0; fpsFrames = 0; paint(); }
    if (probation > 0) probation -= ms / 1000;
    if (mode !== 'auto') return;

    evalAcc += ms / 1000;
    if (evalAcc < 0.9) return;
    evalAcc = 0;

    // 20 ms ≈ 50 fps: below that the match is visibly not smooth.
    if (ema > 18 || worst > 34) {
      degrade();
      goodAcc = 0;
    } else if (ema < 17.2 && worst < 24 && probation <= 0) {
      goodAcc += 0.9;
      // Six seconds of clean frames before asking for more work.
      if (goodAcc >= 5.4) { goodAcc = 0; upgrade(); }
    } else {
      goodAcc = 0;
    }
    worst = ema;
  }

  /** True when the floodlight shadow maps should be re-rendered this frame. */
  function shadowDue(dt) {
    const hz = settings().shadowHz;
    shadowAcc += dt;
    if (shadowAcc >= 1 / hz) { shadowAcc = 0; return true; }
    return false;
  }

  /** True when the skeleton pose stack should run this frame. */
  function poseDue(dt) {
    const hz = settings().poseHz;
    if (hz >= 119) return true;
    poseAcc += dt;
    if (poseAcc >= 1 / hz) { poseAcc = 0; return true; }
    return false;
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'p' || e.key === 'P') {
      visible = !visible; paint();
    } else if (e.key === 'o' || e.key === 'O') {
      cycle();
    }
  });

  return {
    get tier() { return tier; },
    get mode() { return mode; },
    get scale() { return scale; },
    get isMobile() { return isMobile; },
    settings,
    /** Wire the display-side modules once they exist, then apply. */
    attach(d) {
      deps = d;
      // Manual shadow refresh: the renderer no longer redraws three maps on
      // every single frame, the governor decides when they are stale.
      renderer.shadowMap.autoUpdate = false;
      applyAll();
    },
    frame,
    shadowDue,
    poseDue,
    cycle,
    /** Settings owns the chip's visibility; P still toggles it ad hoc. */
    setVisible(v) { visible = !!v; paint(); },
    setMode,
    setTier,
    applyAll,
    onResize: applyPixelRatio,
    state: () => ({
      mode, tier, scale: +scale.toFixed(2), fps: +fps.toFixed(1),
      frameMs: +ema.toFixed(2), worstMs: +worst.toFixed(2),
      ceilingTier, ceilingScale,
      settings: settings(), pixelRatio: renderer.getPixelRatio(),
    }),
  };
}
