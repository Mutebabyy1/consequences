// Round twenty-five — harbor ambience, made in the browser: no
// audio files, nothing downloaded. A WebAudio graph: low filtered
// noise for water against the pilings, a slow swell for the harbor's
// breathing, and — every so often — one soft bell tone, the way the
// real bell sounds across water at night. Off by default; the
// Settings switch (and only the switch) starts it, because a page
// that makes noise uninvited is a page that gets closed.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bellTimer: ReturnType<typeof setInterval> | null = null;

function bell(volume: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const notes = [196, 147, 165]; // a low, harbor-bell figure
  const f = notes[Math.floor(Math.random() * notes.length)]!;
  for (const [i, mult] of [1, 2.02, 2.94].entries()) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = f * mult;
    const peak = volume * (i === 0 ? 0.16 : 0.05);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 3.4);
  }
}

export function startAmbience(volume: number) {
  stopAmbience();
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = Math.min(1, Math.max(0, volume));
    master.connect(ctx.destination);

    // Water: looping noise through a lowpass, swelling slowly.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.22;
    lfo.connect(lfoGain).connect(waterGain.gain);
    src.connect(filter).connect(waterGain).connect(master);
    src.start();
    lfo.start();

    bell(1);
    bellTimer = setInterval(() => {
      if (Math.random() < 0.75) bell(1);
    }, 21000);
  } catch {
    ctx = null;
    master = null;
  }
}

export function setAmbienceVolume(volume: number) {
  if (master && ctx) {
    master.gain.setTargetAtTime(
      Math.min(1, Math.max(0, volume)),
      ctx.currentTime,
      0.2,
    );
  }
}

export function stopAmbience() {
  if (bellTimer) {
    clearInterval(bellTimer);
    bellTimer = null;
  }
  if (ctx) {
    const closing = ctx;
    ctx = null;
    master = null;
    void closing.close().catch(() => undefined);
  }
}

export function ambienceRunning(): boolean {
  return ctx !== null;
}
