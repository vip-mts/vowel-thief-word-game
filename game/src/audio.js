// Tiny sounds, made with the Web Audio API and no audio files: a bright blip for a correct
// vowel, a low buzz for a wrong one, a little arpeggio for a win, and a soft click for a hint.
// Everything is guarded: with no audio device, or before the first gesture, sound() just
// returns and the game plays on silently.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, at, duration, type, gainValue) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(ctx.currentTime + at);
      oscillator.stop(ctx.currentTime + at + duration + 0.05);
    } catch {
      // Sound is garnish: a failed note never stops the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** The first user gesture wakes the audio context (browsers block sound before one). */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    },
    sound(name) {
      if (muted) return;
      if (name === 'correct') {
        tone(660, 0, 0.12, 'sine', 0.12);
        tone(880, 0.07, 0.16, 'sine', 0.12);
      } else if (name === 'wrong') {
        tone(160, 0, 0.22, 'sawtooth', 0.06);
      } else if (name === 'round') {
        tone(523, 0, 0.12, 'sine', 0.12);
        tone(659, 0.08, 0.12, 'sine', 0.12);
        tone(784, 0.16, 0.2, 'sine', 0.12);
      } else if (name === 'win') {
        tone(523, 0, 0.14, 'sine', 0.12);
        tone(659, 0.12, 0.14, 'sine', 0.12);
        tone(784, 0.24, 0.14, 'sine', 0.12);
        tone(1047, 0.36, 0.3, 'sine', 0.12);
      } else if (name === 'lose') {
        tone(392, 0, 0.2, 'sine', 0.1);
        tone(311, 0.18, 0.3, 'sine', 0.1);
      } else if (name === 'hint') {
        tone(440, 0, 0.1, 'triangle', 0.1);
      }
    },
  };
}
