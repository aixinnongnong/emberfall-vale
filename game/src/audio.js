// Emberfall Vale — tiny WebAudio bleeps, no audio assets.
//
// Every sound is one or more short oscillator notes with a soft
// attack/decay envelope, mixed through a quiet master gain. The
// AudioContext is created lazily on the first user gesture (see

const MASTER_GAIN = 0.15;

const SOUNDS = {
  pickup: [[880, 0, 0.09, 'sine'], [1318.5, 0.07, 0.13, 'sine']],
  quest: [[523.25, 0, 0.12, 'triangle'], [659.25, 0.1, 0.12, 'triangle'], [783.99, 0.2, 0.2, 'triangle']],
  talk: [[392, 0, 0.08, 'sine'], [440, 0.09, 0.1, 'sine']],
  mount: [[196, 0, 0.07, 'square'], [196, 0.12, 0.07, 'square'], [293.66, 0.24, 0.14, 'triangle']],
  beacon: [[659.25, 0, 0.5, 'sine'], [987.77, 0.05, 0.45, 'sine'], [1318.5, 0.12, 0.4, 'sine']],
  win: [[523.25, 0, 0.16, 'triangle'], [659.25, 0.15, 0.16, 'triangle'], [783.99, 0.3, 0.16, 'triangle'], [1046.5, 0.45, 0.45, 'triangle']],
  hurt: [[220, 0, 0.14, 'sawtooth'], [164.81, 0.1, 0.18, 'sawtooth']],
  click: [[660, 0, 0.05, 'sine']],
  shard: [[1567.98, 0, 0.1, 'sine'], [2093, 0.08, 0.16, 'sine']],
  discover: [[440, 0, 0.18, 'triangle'], [554.37, 0.14, 0.18, 'triangle'], [659.25, 0.28, 0.3, 'triangle']],
};

function playNote(ctx, master, note) {
  const [frequency, offset, duration, waveform] = note;
  try {
    const start = ctx.currentTime + offset;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(1, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  } catch (error) {
  }
}

export function createAudio() {
  return {
    ctx: null,
    muted: false,
    master: null,

    unlock() {
      try {
        if (!this.ctx) {
          const Constructor =
            window.AudioContext || window.webkitAudioContext;
          if (!Constructor) return;
          this.ctx = new Constructor();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
          const resumed = this.ctx.resume();
          if (resumed && typeof resumed.catch === 'function') {
            resumed.catch(() => {});
          }
        }
      } catch (error) {
        this.ctx = null;
        this.master = null;
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      try {
        if (this.master) {
          this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
        }
      } catch (error) {
      }
      return this.muted;
    },

    play(kind) {
      try {
        if (this.muted || !this.ctx || !this.master) return;
        const notes = SOUNDS[kind];
        if (!notes) return;
        for (const note of notes) {
          playNote(this.ctx, this.master, note);
        }
      } catch (error) {
      }
    },
  };
}
