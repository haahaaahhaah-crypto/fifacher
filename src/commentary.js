import { STAR } from './util.js';

// Commentary for the star, spoken by the browser's own speech synthesiser —
// the one way to get a real voice without shipping an audio file. French
// voice, French lines.
//
// Two browser realities shape this module:
//  1. Autoplay policy: speech is refused until the user has interacted with the
//     page at least once, so nothing is queued before the first gesture.
//  2. Voice lists load asynchronously (and are empty on the first call in
//     Chrome), so the French voice is resolved lazily on every utterance.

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
  'Le magicien de Draguignan.',
  'Il est dans un autre monde.',
  'Quel monstre sacré !',
];

const GOAL_LINES = [
  'BUUUT ! Évidemment, c’est lui !',
  'Et voilà ! Encore un chef-d’œuvre !',
  'Imparable ! Le gardien n’a rien pu faire.',
  'Quelle frappe ! C’est somptueux !',
  'Il ne rate jamais. Jamais !',
];

export function createCommentary({ match, rng }) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  const state = { enabled: !!synth, muted: false, unlocked: false };
  if (!synth) return { update() {}, toggleMute() {}, get muted() { return true; } };

  // Never talk over a headless capture.
  let capture = false;
  try {
    const q = new URLSearchParams(location.search);
    capture = q.has('t') && q.get('live') !== '1';
  } catch (e) { /* ignore */ }

  const pick = (arr) => arr[Math.floor((rng ? rng() : Math.random()) * arr.length) % arr.length];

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

  function say(text, { rate = 1.03, pitch = 1.0, volume = 1 } = {}) {
    if (!state.enabled || state.muted || capture || !state.unlocked) return;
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
    window.addEventListener(ev, unlock, { once: false, passive: true });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') {
      state.muted = !state.muted;
      if (state.muted) { try { synth.cancel(); } catch (err) { /* ignore */ } }
    }
  });

  const NAME = `${STAR.first} ${STAR.name.charAt(0)}${STAR.name.slice(1).toLowerCase()}`;

  const canSpeak = () => state.enabled && !state.muted && !capture && state.unlocked;

  // announced, not "was selected": if he is already the selected player while
  // speech is still locked (before the first gesture, or during a ?t= warm-up),
  // a plain rising-edge test would burn the line on a no-op and then sit in
  // cooldown. This latches instead, so the line fires the moment speech opens.
  let announced = false;
  let cooldown = 0;          // seconds; stops it chattering on rapid switches
  let pendingSelect = 0;     // small delay so the line lands after the switch

  match.onEvent((type, data) => {
    if (type !== 'goal' || !data) return;
    const scorer = data.number != null ? data.number : (data.scorer && data.scorer.number);
    if (data.team === STAR.team || scorer === STAR.number) {
      if (scorer === STAR.number) { say(`${NAME} ! ${pick(GOAL_LINES)}`, { rate: 1.12, pitch: 1.06 }); cooldown = 6; }
    }
  });

  return {
    debug: () => ({ ...state, capture, cooldown, announced, pending: pendingSelect }),
    get muted() { return state.muted; },
    toggleMute() { state.muted = !state.muted; if (state.muted) synth.cancel(); },
    update(dt) {
      if (cooldown > 0) cooldown -= dt;
      const cur = match.controlledPlayer;
      const isStar = !!(cur && cur.star);
      if (!isStar) announced = false;           // re-arm when he is deselected
      else if (!announced && cooldown <= 0 && canSpeak()) {
        announced = true;
        pendingSelect = 0.12;
        cooldown = 7 + (rng ? rng() : Math.random()) * 4;
      }
      if (pendingSelect > 0) {
        pendingSelect -= dt;
        if (pendingSelect <= 0) say(`${NAME} ! ${pick(LINES)}`);
      }
    },
  };
}
