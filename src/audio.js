// Small WebAudio sounds for Emberwild: every sound is a few oscillators,
// no audio files, nothing fetched. The audio context is created on the
// first user gesture, as browsers require.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  /** One tone: frequency slide from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, volume, delay = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      tone(180, 70, 0.09, 'square', 0.12);
    },
    mine() {
      tone(900, 300, 0.07, 'triangle', 0.1);
      tone(1400, 900, 0.05, 'triangle', 0.06, 0.02);
    },
    pickup() {
      tone(620, 940, 0.1, 'sine', 0.12);
    },
    craft() {
      tone(440, 440, 0.08, 'sine', 0.12);
      tone(660, 660, 0.1, 'sine', 0.12, 0.09);
    },
    eat() {
      tone(300, 520, 0.12, 'sine', 0.1);
    },
    hurt() {
      tone(220, 90, 0.25, 'sawtooth', 0.14);
    },
    wolfDown() {
      tone(160, 40, 0.3, 'sawtooth', 0.12);
    },
    growl() {
      tone(75, 55, 0.6, 'sawtooth', 0.1);
      tone(82, 60, 0.55, 'square', 0.05, 0.05);
    },
    dawn() {
      tone(392, 392, 0.15, 'sine', 0.1);
      tone(523, 523, 0.2, 'sine', 0.1, 0.14);
      tone(659, 659, 0.25, 'sine', 0.08, 0.28);
    },
  };
}
