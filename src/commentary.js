import { SUPER_STARS } from './util.js';

// Commentary for the star players, spoken by the browser's own speech
// synthesiser — the only way to get a real voice without shipping an audio
// file. French voice, French lines.
//
// Two browser realities shape this module:
//  1. Autoplay policy: speech is refused until the user has interacted with the
//     page at least once, so the announcement LATCHES rather than edge-triggers
//     (see `announced`) — otherwise a line queued while speech is still locked
//     is burned on a no-op and then sits in cooldown.
//  2. Voice lists load asynchronously (and are empty on the first call in
//     Chrome), so the French voice is resolved lazily, and assigning a bad one
//     must never take the line down with it.

const LINES = [
  'Quel joueur incroyable !',
  'Une technique surnaturelle !',
  'Il est absolument intouchable ce soir.',
  'Le meilleur joueur du monde, tout simplement.',
  'Quelle classe ! Quelle élégance !',
  'Personne ne peut l’arrêter.',
  'Un génie du ballon rond.',
  'Regardez-moi ce talent.',
  'Il fait ce qu’il veut avec ce ballon.',
  'Le stade entier se lève pour lui.',
  'Extraordinaire ! Tout simplement extraordinaire.',
  'Une vitesse hallucinante !',
  'Il est dans un autre monde.',
  'Quel monstre sacré !',
];

// Per-player flavour, so the two brothers never sound interchangeable.
const OWN_LINES = {
  10: [
    'Le magicien de Draguignan !',
    'La foudre en personne !',
    'Il a le feu aux crampons !',
  ],
  7: [
    'L’architecte du jeu !',
    'Une intelligence de jeu phénoménale.',
    'Il voit le football avant tout le monde.',
    'Le cerveau de cette équipe !',
  ],
};

const GOAL_LINES = [
  'BUUUT ! Évidemment, c’est lui !',
  'Et voilà ! Encore un chef-d’œuvre !',
  'Imparable ! Le gardien n’a rien pu faire.',
  'Quelle frappe ! C’est somptueux !',
  'Il ne rate jamais. Jamais !',
];

const DUO_LINE = 'Les frères Acher, quelle famille !';

export function createCommentary({ match, rng }) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  const state = { enabled: !!synth, muted: false, unlocked: false };
  if (!synth) return { update() {}, toggleMute() {}, debug: () => ({}), get muted() { return true; } };

  // Never talk over a headless capture.
  let capture = false;
  try {
    const q = new URLSearchParams(location.search);
    capture = q.has('t') && q.get('live') !== '1';
  } catch (e) { /* ignore */ }

  const rnd = () => (rng ? rng() : Math.random());
  const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];

  let voice = null;
  function frenchVoice() {
    if (voice) return voice;
    const all = synth.getVoices() || [];
    voice = all.find((v) => /^fr[-_]FR/i.test(v.lang) && /Thomas|Amelie|Amélie|Audrey/i.test(v.name))
      || all.find((v) => /^fr[-_]/i.test(v.lang))
      || null;
    return voice;
  }
  if (synth.onvoiceschanged !== undefined) {
    synth.addEventListener('voiceschanged', () => { voice = null; frenchVoice(); });
  }

  const canSpeak = () => state.enabled && !state.muted && !capture && state.unlocked;

  function say(text, { rate = 1.03, pitch = 1.0, volume = 1 } = {}) {
    if (!canSpeak()) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      // Assigning a non-SpeechSynthesisVoice throws; the lang hint alone is
      // enough for the engine to pick a French voice, so never let the
      // preferred-voice lookup take the whole line down with it.
      try { const v = frenchVoice(); if (v) u.voice = v; } catch (e) { /* lang wins */ }
      u.lang = 'fr-FR';
      u.rate = rate; u.pitch = pitch; u.volume = volume;
      synth.cancel();          // never let lines stack up on top of each other
      synth.speak(u);
    } catch (e) { /* speech is a nicety, never a failure */ }
  }

  // Speech needs a user gesture first; arm on the first real interaction.
  const unlock = () => {
    if (state.unlocked) return;
    state.unlocked = true;
    try { synth.resume(); } catch (e) { /* ignore */ }
  };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(ev, unlock, { passive: true });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') {
      state.muted = !state.muted;
      if (state.muted) { try { synth.cancel(); } catch (err) { /* ignore */ } }
    }
  });

  const byNumber = new Map(SUPER_STARS.map((s) => [s.number, s]));
  // Each star gets his own pitch so you can tell them apart with your eyes shut.
  const voicePitch = new Map(SUPER_STARS.map((s, i) => [s.number, 1.0 + i * 0.09]));

  let announced = false;     // latched per selection, see header note
  let cooldown = 0;          // seconds; stops it chattering on rapid switches
  let pending = null;        // { t, text, opts }
  let lastSpokenNumber = null;

  match.onEvent((type, data) => {
    if (type !== 'goal' || !data) return;
    const n = data.scorer ? data.scorer.number : data.number;
    const rec = byNumber.get(n);
    if (!rec) return;
    say(`${rec.spoken} ! ${pick(GOAL_LINES)}`, { rate: 1.12, pitch: (voicePitch.get(n) || 1) + 0.06 });
    cooldown = 6;
    lastSpokenNumber = n;
  });

  return {
    debug: () => ({ ...state, capture, cooldown, announced, stars: SUPER_STARS.length }),
    get muted() { return state.muted; },
    toggleMute() { state.muted = !state.muted; if (state.muted) synth.cancel(); },
    update(dt) {
      if (cooldown > 0) cooldown -= dt;
      const cur = match.controlledPlayer;
      const rec = cur && cur.star ? byNumber.get(cur.number) : null;
      if (!rec) { announced = false; }
      else if (!announced && cooldown <= 0 && canSpeak()) {
        announced = true;
        // Switching straight from one brother to the other earns a nod to it.
        const swapped = lastSpokenNumber !== null && lastSpokenNumber !== rec.number;
        const own = OWN_LINES[rec.number];
        const line = swapped && rnd() < 0.35 ? DUO_LINE
          : (own && rnd() < 0.45 ? pick(own) : pick(LINES));
        pending = {
          t: 0.12,
          text: `${rec.spoken} ! ${line}`,
          opts: { pitch: voicePitch.get(rec.number) || 1 },
        };
        cooldown = 7 + rnd() * 4;
        lastSpokenNumber = rec.number;
      }
      if (pending) {
        pending.t -= dt;
        if (pending.t <= 0) { say(pending.text, pending.opts); pending = null; }
      }
    },
  };
}
