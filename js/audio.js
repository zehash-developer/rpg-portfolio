/* Chiptune music and sound effects, synthesised live with the Web Audio API.
   No audio files. Browsers only allow sound after a tap, so call start() from a click. */
Town.audio = (() => {
  const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const noteFreq = name => {
    const m = /^([A-G])(#?)(\d)$/.exec(name);
    const semis = SEMITONE[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (semis - 69) / 12);
  };

  /* ---------- the tune: eight bars, one token per eighth note ----------
     'E5' starts a note, '~' holds it, '.' is a rest. */
  const BPM = 108;
  const STEP_SECONDS = 60 / BPM / 2;
  const LOOKAHEAD_SECONDS = 0.3;   // how far ahead the scheduler queues notes
  const PUMP_INTERVAL_MS = 80;
  const STEPS_PER_BAR = 8;
  const MELODY = [
    'E5 ~ G5 ~ E5 D5 C5 ~',
    'C5 ~ E5 ~ A5 ~ G5 E5',
    'F5 ~ A5 ~ F5 E5 D5 ~',
    'D5 ~ G5 ~ B4 ~ D5 .',
    'E5 ~ G5 ~ C6 ~ B5 G5',
    'G5 ~ E5 ~ B5 ~ A5 G5',
    'A5 ~ F5 ~ C6 ~ A5 F5',
    'G5 ~ F5 E5 D5 ~ ~ .'
  ];
  const CHORDS = [
    ['C3', 'C4', 'E4', 'G4'], ['A2', 'A3', 'C4', 'E4'], ['F2', 'F3', 'A3', 'C4'], ['G2', 'G3', 'B3', 'D4'],
    ['C3', 'C4', 'E4', 'G4'], ['E2', 'E3', 'G3', 'B3'], ['F2', 'F3', 'A3', 'C4'], ['G2', 'G3', 'B3', 'D4']
  ];
  const TOTAL_STEPS = MELODY.length * STEPS_PER_BAR;

  /** Expand a melody string into {step, note, length} events. */
  function parseMelody(bars) {
    const events = [];
    bars.forEach((bar, b) => {
      const tokens = bar.split(' ');
      if (tokens.length !== STEPS_PER_BAR) console.warn(`Melody bar ${b + 1} has ${tokens.length} steps, expected ${STEPS_PER_BAR}.`);
      tokens.forEach((token, i) => {
        if (token === '~') { if (events.length) events[events.length - 1].length++; }
        else if (token !== '.') events.push({ step: b * STEPS_PER_BAR + i, note: token, length: 1 });
      });
    });
    return events;
  }
  const melodyAt = new Map(parseMelody(MELODY).map(e => [e.step, e]));

  /* ---------- engine ---------- */
  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuffer = null;
  let timer = null, nextStepTime = 0, step = 0;
  let muted = Town.storage.get('muted', false);

  function tone(freq, when, duration, { type = 'square', volume = 0.1, bus = sfxBus, slideTo = null } = {}) {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain); gain.connect(bus);
    osc.start(when); osc.stop(when + duration + 0.05);
  }

  function hiss(when, duration, volume, bus) {
    const src = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    src.buffer = noiseBuffer;
    filter.type = 'highpass'; filter.frequency.value = 6000;
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(filter); filter.connect(gain); gain.connect(bus);
    src.start(when); src.stop(when + duration + 0.02);
  }

  function scheduleStep(index, when) {
    const bar = Math.floor(index / STEPS_PER_BAR), beat = index % STEPS_PER_BAR;
    const chord = CHORDS[bar];
    const melody = melodyAt.get(index);
    if (melody) tone(noteFreq(melody.note), when, melody.length * STEP_SECONDS * 0.92, { volume: 0.07, bus: musicBus });
    // bass on the 1st, 2nd (fifth), 3rd and 4th beats
    if (beat % 2 === 0) {
      const root = noteFreq(chord[0]);
      tone(beat % 4 === 0 ? root : root * 1.5, when, STEP_SECONDS * 1.8, { type: 'triangle', volume: 0.16, bus: musicBus });
    }
    // gentle arpeggio under the melody
    const arp = chord[1 + [0, 1, 2, 1][beat % 4]];
    tone(noteFreq(arp), when, STEP_SECONDS * 0.8, { volume: 0.025, bus: musicBus });
    if (beat % 2 === 1) hiss(when, 0.04, 0.05, musicBus);
  }

  function pump() {
    // After a background tab or a suspend, skip the missed steps instead of playing them all at once.
    if (nextStepTime < ctx.currentTime) nextStepTime = ctx.currentTime + 0.1;
    while (nextStepTime < ctx.currentTime + LOOKAHEAD_SECONDS) {
      if (!muted) scheduleStep(step % TOTAL_STEPS, nextStepTime);
      nextStepTime += STEP_SECONDS;
      step++;
    }
  }

  function ensureContext() {
    if (ctx) return true;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    try { ctx = new Ctor(); } catch (e) { return false; }
    master = ctx.createGain(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    musicBus.connect(master); sfxBus.connect(master); master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return true;
  }

  /** Call from a click: unlocks audio and starts the town theme. */
  function start() {
    if (!ensureContext()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (timer) return;
    nextStepTime = ctx.currentTime + 0.1;
    timer = setInterval(pump, PUMP_INTERVAL_MS);
  }

  function setMuted(value) {
    muted = value;
    Town.storage.set('muted', muted);
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
  }

  /** Turn the music down while a dialog is open. */
  function duck(on) {
    if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.35 : 1, ctx.currentTime, 0.12);
  }

  /* ---------- sound effects: all no-ops until start() has run ---------- */
  const sfx = fn => (...args) => { if (ctx && !muted) fn(ctx.currentTime, ...args); };
  const arpeggio = (when, notes, gap, opts) => notes.forEach((n, i) => tone(noteFreq(n), when + i * gap, gap * 1.6, opts));

  const effects = {
    open: sfx(t => arpeggio(t, ['C5', 'E5', 'G5', 'C6'], 0.07, { volume: 0.12 })),
    close: sfx(t => arpeggio(t, ['G5', 'C5'], 0.08, { volume: 0.1 })),
    click: sfx(t => tone(880, t, 0.06, { volume: 0.08 })),
    blip: sfx(t => tone(700 + Math.random() * 200, t, 0.04, { volume: 0.05 })),
    step: sfx(t => hiss(t, 0.03, 0.05, sfxBus)),
    chirp: sfx((t, pitch = 600) => {
      tone(pitch, t, 0.1, { volume: 0.1, slideTo: pitch * 1.6 });
      tone(pitch * 1.2, t + 0.13, 0.12, { volume: 0.1, slideTo: pitch * 1.9 });
    }),
    oracle: sfx(t => ['C4', 'G4', 'D5', 'E5'].forEach((n, i) =>
      tone(noteFreq(n), t + i * 0.12, 2.2, { type: 'triangle', volume: 0.1 }))),
    fanfare: sfx(t => arpeggio(t, ['G4', 'C5', 'E5', 'G5', 'E5', 'G5', 'C6'], 0.11, { volume: 0.12 }))
  };

  return { start, setMuted, duck, isMuted: () => muted, ...effects };
})();
