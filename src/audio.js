// Stadium atmosphere, synthesised live with Web Audio. No audio files, no
// network, nothing copyrighted — same rule as the rest of the project.
//
// Layers:
//   crowd     filtered noise bed whose level and brightness track excitement
//   chant     terrace pattern: kick drum + massed claps + a sung two-note "oh"
//   roar      swell on a goal
//   anthem    a short ORIGINAL entrance fanfare at kickoff
//
// Everything is scheduled ahead of time on the AudioContext clock rather than
// from requestAnimationFrame, because rAF jitter is audible as unsteady rhythm.

const MASTER = 0.5;

export function createAudio({ match, rng }) {
  const noop = { update() {}, toggleMute() {}, anthem() {}, get muted() { return true; }, debug: () => ({}) };
  if (typeof window === 'undefined') return noop;

  let capture = false;
  try {
    const q = new URLSearchParams(location.search);
    capture = q.has('t') && q.get('live') !== '1';
  } catch (e) { /* ignore */ }
  if (capture) return noop;

  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return noop;

  const rnd = () => (rng ? rng() : Math.random());

  let ctx = null, master = null, crowdGain = null, crowdFilter = null;
  let noiseBuf = null;
  let started = false, muted = false;
  let excite = 0.15, exciteTarget = 0.15;
  let nextChant = 0, chantOn = false;

  function makeNoise() {
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    // Pink-ish noise: cheap one-pole smoothing of white noise. Pure white is
    // hissy and reads as radio static rather than a crowd.
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd() * 2 - 1;
      last = (last + 0.045 * w) / 1.045;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function start() {
    if (started) return;
    started = true;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);

    noiseBuf = makeNoise();

    // --- crowd bed ---
    crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 620;
    crowdFilter.Q.value = 0.55;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.0;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.connect(crowdFilter);
    crowdFilter.connect(crowdGain);
    crowdGain.connect(master);
    src.start();

    // A second, darker layer gives the bed some body underneath the hiss.
    const lowF = ctx.createBiquadFilter();
    lowF.type = 'lowpass';
    lowF.frequency.value = 260;
    const lowG = ctx.createGain();
    lowG.gain.value = 0.5;
    const src2 = ctx.createBufferSource();
    src2.buffer = noiseBuf;
    src2.loop = true;
    src2.playbackRate.value = 0.83;   // decorrelate from the first layer
    src2.connect(lowF); lowF.connect(lowG); lowG.connect(crowdGain);
    src2.start();

    nextChant = ctx.currentTime + 6;
  }

  // ---- one-shot voices ------------------------------------------------------
  function kick(t, gain = 0.9) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.30);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.32);
  }

  function clap(t, gain = 0.5) {
    // Massed hands: a short noise burst, band-limited, with a tiny spread of
    // three grains so it reads as a crowd rather than one pair of hands.
    for (let i = 0; i < 3; i++) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.playbackRate.value = 1 + i * 0.06;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1500 + i * 320; f.Q.value = 1.1;
      const g = ctx.createGain();
      const t0 = t + i * 0.011;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain * (1 - i * 0.22), t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.13);
      s.connect(f); f.connect(g); g.connect(master);
      s.start(t0, rnd() * 1.5); s.stop(t0 + 0.15);
    }
  }

  // Massed "oh" — detuned saw stack through a formant-ish filter.
  function voiceChord(t, freq, dur, gain = 0.16) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.09);
    g.gain.setValueAtTime(gain, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 950; f.Q.value = 0.8;
    g.connect(f); f.connect(master);
    for (const cents of [-9, -3, 4, 11]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq * Math.pow(2, cents / 1200);
      o.connect(g);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }

  function brass(t, freq, dur, gain = 0.2) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.045);
    g.gain.setValueAtTime(gain * 0.85, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(700, t);
    f.frequency.linearRampToValueAtTime(2600, t + 0.08);
    f.frequency.linearRampToValueAtTime(1400, t + dur);
    g.connect(f); f.connect(master);
    for (const [mul, det] of [[1, -6], [1, 7], [2, 0]]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq * mul * Math.pow(2, det / 1200);
      const og = ctx.createGain();
      og.gain.value = mul === 2 ? 0.35 : 1;
      o.connect(og); og.connect(g);
      o.start(t); o.stop(t + dur + 0.02);
    }
  }

  // ---- patterns -------------------------------------------------------------
  // A terrace chant: four-on-the-floor drum, claps on the off-beats, and a
  // rising two-note "oh oh" over the top. Original, generic, no melody quoted.
  function scheduleChant(t0) {
    const beat = 0.5;                       // 120 bpm
    const bars = 4;
    for (let b = 0; b < bars; b++) {
      for (let i = 0; i < 4; i++) {
        const t = t0 + (b * 4 + i) * beat;
        kick(t, i === 0 ? 0.95 : 0.62);
        if (i % 2 === 1) clap(t, 0.55);
      }
      const base = t0 + b * 4 * beat;
      voiceChord(base, 146.83, 0.9, 0.14);          // D3
      voiceChord(base + beat * 2, 174.61, 0.9, 0.14); // F3
    }
    return t0 + bars * 4 * beat;
  }

  function roar(t) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.Q.value = 0.5;
    f.frequency.setValueAtTime(400, t);
    f.frequency.linearRampToValueAtTime(1500, t + 0.7);
    f.frequency.linearRampToValueAtTime(700, t + 4.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, t);
    g.gain.linearRampToValueAtTime(0.62, t + 0.5);
    g.gain.setValueAtTime(0.62, t + 2.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 5.2);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + 5.4);
    // whistles on top
    for (let i = 0; i < 7; i++) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      const ts = t + 0.15 + rnd() * 2.4;
      o.type = 'sine';
      o.frequency.setValueAtTime(1900 + rnd() * 900, ts);
      og.gain.setValueAtTime(0, ts);
      og.gain.linearRampToValueAtTime(0.05, ts + 0.03);
      og.gain.exponentialRampToValueAtTime(0.0008, ts + 0.4);
      o.connect(og); og.connect(master);
      o.start(ts); o.stop(ts + 0.45);
    }
  }

  // Original entrance fanfare — a rising modal figure over a drum, written to
  // feel like walk-out music without quoting any existing song.
  function anthem() {
    if (!started || muted) return;
    const t0 = ctx.currentTime + 0.15;
    const beat = 0.44;
    const D = 146.83, F = 174.61, G = 196.0, A = 220.0, C = 261.63, D4 = 293.66;
    const line = [
      [D, 1], [D, 0.5], [F, 0.5], [G, 1], [A, 1],
      [A, 0.5], [C, 0.5], [D4, 1.5], [A, 0.5], [G, 2],
    ];
    let t = t0;
    for (const [f, len] of line) {
      brass(t, f, len * beat * 0.95, 0.19);
      t += len * beat;
    }
    for (let i = 0; i < 20; i++) {
      kick(t0 + i * beat, i % 4 === 0 ? 0.85 : 0.5);
      if (i % 2 === 1) clap(t0 + i * beat, 0.4);
    }
    // crowd lifts under the fanfare
    if (crowdGain) {
      const g = crowdGain.gain;
      g.cancelScheduledValues(t0);
      g.setValueAtTime(g.value, t0);
      g.linearRampToValueAtTime(0.5, t0 + 0.6);
    }
  }

  // ---- wiring ---------------------------------------------------------------
  const unlock = () => {
    if (started) return;
    start();
    if (ctx.state === 'suspended') ctx.resume();
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(ev, unlock, { passive: true });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM') return;
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05);
  });

  match.onEvent((type) => {
    if (!started || muted) return;
    if (type === 'goal') { roar(ctx.currentTime + 0.05); nextChant = ctx.currentTime + 7; }
    else if (type === 'kickoff') anthem();
    else if (type === 'save') clap(ctx.currentTime + 0.02, 0.65);
  });

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.05);
    },
    anthem,
    debug: () => ({ started, muted, state: ctx && ctx.state, excite: +excite.toFixed(2) }),
    update(dt, excitement) {
      if (!started || !ctx) return;
      exciteTarget = Math.max(0, Math.min(1, excitement || 0));
      excite += (exciteTarget - excite) * Math.min(1, dt * 1.6);
      const t = ctx.currentTime;
      // Level and brightness both rise with the match: a lifted crowd is louder
      // AND higher-pitched, not just louder.
      crowdGain.gain.setTargetAtTime(0.16 + excite * 0.5, t, 0.25);
      crowdFilter.frequency.setTargetAtTime(520 + excite * 900, t, 0.4);
      // Chant scheduling, with a wider gap when the match is quiet.
      if (!chantOn && t > nextChant) {
        chantOn = true;
        const end = scheduleChant(t + 0.1);
        nextChant = end + 10 + rnd() * 14 - excite * 6;
        setTimeout(() => { chantOn = false; }, (end - t) * 1000);
      }
    },
  };
}
