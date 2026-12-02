// Synthesised sound, no audio files: a tiny WebAudio kit. Pickup blips climb in pitch with
// the combo, the pulse is a filtered sweep, a hit is a noise burst, and a new wave and the
// game over each get a short phrase. Nothing here loads anything; muted stays muted.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noise(duration, volume) {
    const ctx = ensure();
    if (!ctx || muted) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
    pickup(combo) {
      const base = 520 * Math.pow(1.059, Math.min(combo, 12));
      tone(base, 0.09, 'sine', 0.5);
      tone(base * 2, 0.06, 'sine', 0.18);
    },
    golden() {
      tone(660, 0.1, 'triangle', 0.5);
      tone(990, 0.14, 'triangle', 0.4);
      tone(1320, 0.18, 'triangle', 0.3);
    },
    pulse() { tone(180, 0.28, 'sawtooth', 0.35, 900); },
    hit() { noise(0.3, 0.6); tone(140, 0.25, 'square', 0.3, 55); },
    shield() { tone(880, 0.12, 'sine', 0.4, 440); },
    wave() {
      tone(392, 0.1, 'triangle', 0.4);
      tone(523, 0.1, 'triangle', 0.4);
      tone(659, 0.18, 'triangle', 0.4);
    },
    over() {
      tone(392, 0.22, 'triangle', 0.4);
      tone(311, 0.22, 'triangle', 0.4);
      tone(233, 0.4, 'triangle', 0.4);
    },
  };
}
