import * as THREE from 'three';
import { makeRng, TEAMS, VENUE, applyFixture, setTextureQuality } from './util.js';
import { createInput } from './input.js';
import { createLighting } from './lighting.js';
import { createPitch } from './pitch.js';
import { createStadium } from './stadium.js';
import { createCrowd } from './crowd.js';
import { createBall } from './ball.js';
import { createTeams, setBodyDetail } from './players.js';
import { createMatch } from './match.js';
import { createCameraRig } from './cameraRig.js';
import { createHud } from './hud.js';
import { createPostFX } from './postfx.js';
import { createCommentary } from './commentary.js';
import { createAudio } from './audio.js';
import { createPerf, detectMobile } from './perf.js';
import { resolveFixture, squadRating, ACHER_ID, DEFAULT_HOME, DEFAULT_AWAY } from './club.js';
import { createSettings } from './settings.js';
import { createMenu } from './menu.js';
import { createTeamPicker, createPickerButton } from './teampick.js';

const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '7', 10);
const SHOT_T = params.get('t') ? parseFloat(params.get('t')) : null;
const CAM_MODE = params.get('cam') || 'broadcast';
// Coarse pointer + small viewport => phone/tablet, which starts on the cheap
// path (smaller crowd, smaller textures, fewer shadow casters).
const IS_MOBILE = detectMobile();
// Player preferences (torcida, qualidade, som, narração, chip). The URL wins
// over storage so a capture stays deterministic.
const prefs = createSettings(params);
const LIVE = params.get('live') === '1'; // keep animating even in shot mode

// --- Fixture ---------------------------------------------------------------
// XFC 27 supplies the clubs. `home`/`away` take a club id from src/xfc27.js;
// `acher-family` (on either side) restores the original hand-authored
// exhibition, Acher cheats included. With no params at all the default is a
// Brasileirão fixture.
const HOME_ID = params.get('home') || DEFAULT_HOME;
const AWAY_ID = params.get('away') || DEFAULT_AWAY;
const EXHIBITION = HOME_ID === ACHER_ID || AWAY_ID === ACHER_ID;
const FIXTURE = EXHIBITION ? null : applyFixture(resolveFixture(HOME_ID, AWAY_ID));

const SIM_DT = 1 / 120;
// A slow frame must not buy itself a pile of catch-up simulation: 30 substeps
// of AI + locomotion on top of an already late frame is how a hitch turns into
// a freeze. Eight is 66 ms of sim — full match speed down to 15 fps, about
// 1.3 ms of CPU now that posing is out of this loop — and any debt beyond that
// is dropped rather than carried.
const MAX_SUBSTEPS = 8;

// --- Renderer ---------------------------------------------------------------
// antialias:false on purpose. Every frame is rendered into the composer's own
// target and only a fullscreen quad ever reaches the default framebuffer, so
// MSAA here would allocate and resolve a multisample backbuffer for a quad that
// has no edges. All antialiasing lives in postfx, where it does something.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// Phone panels are 3x DPR; rendering a 1080p-class scene at 3x melts the GPU
// and the battery for detail nobody can resolve at arm's length. The cap and
// the render scale below it both belong to the perf governor.
// A stored quality choice is handed to the governor as if it were ?q=, so
// there is exactly one code path for "the user pinned a tier".
const perfParams = new URLSearchParams(params);
if (prefs.get('quality') !== 'auto') perfParams.set('q', prefs.get('quality'));
else perfParams.delete('q');
const perf = createPerf({ renderer, params: perfParams });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.settings().dprCap));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').appendChild(renderer.domElement);

// Texture sampling cost and body tessellation are decided before the first
// canvas is painted / the first squad is built — both are build-time choices
// the governor cannot revisit mid-match without rebuilding the world.
setTextureQuality({ anisotropy: perf.settings().aniso });
setBodyDetail(perf.settings().bodyDetail);

const scene = new THREE.Scene();
const rng = makeRng(SEED);
// `quality` stays as the coarse two-value flag the older modules and tools
// read; `perf` carries the real per-tier settings.
const ctx = {
  scene, renderer, rng, perf,
  quality: perf.tier === 'low' ? 'low' : 'high',
  squads: FIXTURE ? { home: FIXTURE.homeSquad, away: FIXTURE.awaySquad } : null,
};

// --- Build world ------------------------------------------------------------
const lighting = createLighting(ctx);
const pitch = createPitch(ctx);
const stadium = createStadium(ctx);
const crowd = createCrowd(ctx);
// The bowl is the single most expensive thing in the frame (~44% of it on a
// software rasteriser). Turning it off is the lever that lets a phone run the
// MEDIUM tier instead of LEVE, so it is a setting, not a compile-time flag.
crowd.group.visible = prefs.get('crowd');
const ball = createBall(ctx);
const teams = createTeams(ctx);
const match = createMatch(ctx, { ball, teams, pitch });
const rig = createCameraRig(ctx, { ball, teams, match });
// Published so world-space UI (the controlled-player marker) can billboard.
ctx.camera = rig.camera;
const hud = createHud({ match });
const postfx = createPostFX(ctx, { camera: rig.camera });
const input = createInput();
const commentary = createCommentary({
  match,
  rng: makeRng(SEED ^ 0x9e37),
  roster: FIXTURE ? { home: FIXTURE.homeSquad, away: FIXTURE.awaySquad } : null,
  lang: params.get('lang') || (FIXTURE ? FIXTURE.lang : 'fr-FR'),
  venue: { short: VENUE.short, team: TEAMS.home.short },
  exhibition: EXHIBITION,
});
const audio = createAudio({ match, rng: makeRng(SEED ^ 0x51ab) });

rig.setMode(CAM_MODE);

perf.attach({ postfx, lighting, onResize: () => resize() });

// --- Team picker -----------------------------------------------------------
// Shot mode is a headless capture: no modal, no button, nothing over the frame.
let picker = null;
if (SHOT_T === null) {
  const keep = new URLSearchParams();
  for (const k of ['q', 'quality', 'perf', 'cam', 'cicada', 'lang']) {
    if (params.has(k)) keep.set(k, params.get(k));
  }
  picker = createTeamPicker({
    homeId: EXHIBITION ? ACHER_ID : HOME_ID,
    awayId: EXHIBITION ? ACHER_ID : AWAY_ID,
    seed: SEED,
    extraParams: keep.toString(),
  });
  createPickerButton(picker);
}

// --- XFC hub + settings ----------------------------------------------------
// The menu replaces the old first-run picker modal: it introduces the fixture,
// the database and the settings in one place, and holds the match at the
// kickoff until the player presses Jogar.
const ovr = (id) => { try { return squadRating(id); } catch (e) { return null; } };
const menu = createMenu({
  settings: prefs,
  perf,
  picker,
  rig,
  audio,
  commentary,
  capture: SHOT_T !== null,
  venue: VENUE,
  fixture: FIXTURE ? {
    home: { ...TEAMS.home, ovr: ovr(HOME_ID) },
    away: { ...TEAMS.away, ovr: ovr(AWAY_ID) },
    competition: VENUE.competition,
  } : null,
});

/** Push a preference into the subsystem that owns it. */
function applyPref(key) {
  const v = prefs.get(key);
  if (key === 'crowd') {
    crowd.group.visible = v;
    renderer.shadowMap.needsUpdate = true;
  } else if (key === 'quality') {
    perf.setMode(v);
  } else if (key === 'fps') {
    perf.setVisible(v);
  } else if (key === 'sound') {
    if (audio.muted === v) audio.toggleMute();
  } else if (key === 'voice') {
    if (commentary.muted === v) commentary.toggleMute();
  }
}
prefs.on(applyPref);
// 'quality' is deliberately absent: the governor was constructed with the
// pinned tier already, and calling setMode('auto') here would jump straight to
// the optimistic ceiling instead of starting in the middle and climbing.
for (const k of ['crowd', 'fps', 'sound', 'voice']) applyPref(k);
if (SHOT_T === null) menu.open();

window.__APP = {
  scene, renderer, ball, teams, match, rig, commentary, audio, perf, postfx, THREE,
  fixture: FIXTURE, picker, crowd, settings: prefs, menu,
};

// --- Loop -------------------------------------------------------------------
function simTick(dt) {
  match.setUserInput(input.sample());
  match.update(dt);
  teams.step(dt);
  ball.update(dt);
}

function frameUpdate(dt) {
  const ex = match.state ? match.state.excitement || 0 : 0;
  // Skeletons at display rate (or the tier's pose rate), never at sim rate.
  if (perf.poseDue(dt)) teams.pose(dt);
  if (crowd.group.visible) crowd.update(dt, ex);
  lighting.update(dt);
  if (stadium.update) stadium.update(dt);
  if (pitch.update) pitch.update(dt, match.state);
  rig.update(dt);
  hud.update(dt);
  commentary.update(dt);
  audio.update(dt, ex);
  if (postfx.update) postfx.update(dt);
}

function render() {
  postfx.composer.render();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  // The governor owns the pixel ratio (DPR cap × render scale); asking for it
  // here instead of recomputing keeps the two from fighting each other.
  renderer.setSize(w, h);
  rig.camera.aspect = w / h;
  rig.camera.updateProjectionMatrix();
  postfx.resize(w, h);
  renderer.shadowMap.needsUpdate = true;
}
window.addEventListener('resize', resize);
// iOS fires orientationchange before the viewport metrics settle.
window.addEventListener('orientationchange', () => setTimeout(resize, 250));

if (SHOT_T !== null) {
  // Deterministic warm-up: fast-forward the sim, converge the camera, render once.
  const ticks = Math.round(SHOT_T / SIM_DT);
  for (let i = 0; i < ticks; i++) {
    simTick(SIM_DT);
    if (i % 2 === 0) frameUpdate(SIM_DT * 2);
  }
  // Extra rig/crowd settle so smoothing has converged on the final state.
  for (let i = 0; i < 240; i++) frameUpdate(1 / 60);
  resize();
  render();
  window.__SHOT_READY = true;
  if (LIVE) startLoop();
} else {
  startLoop();
}

function startLoop() {
  let last = performance.now();
  let acc = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    // Wall clock between presented frames: this is what the player feels, and
    // it accounts for GPU back-pressure that a CPU-side timer cannot see.
    const rawMs = now - last;
    let frameDt = rawMs / 1000;
    last = now;
    frameDt = Math.min(frameDt, 0.25);
    // The hub and the settings panel hold the match where it stands: the
    // scene keeps rendering behind them, but the clock does not run.
    if (menu.blocksSim) {
      acc = 0;
    } else {
      acc += frameDt;
      let steps = 0;
      while (acc >= SIM_DT && steps < MAX_SUBSTEPS) {
        simTick(SIM_DT);
        acc -= SIM_DT;
        steps++;
      }
      if (acc > SIM_DT) acc = 0; // behind and out of budget: drop the debt
    }
    frameUpdate(frameDt);
    // Shadow maps are the most expensive thing in the frame that nobody needs
    // at 60 Hz — a floodlight shadow moving at 30 Hz is indistinguishable.
    if (perf.shadowDue(frameDt)) renderer.shadowMap.needsUpdate = true;
    render();
    perf.frame(rawMs);
  });
}
