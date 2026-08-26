/**
 * Audio synthesizer for TV Box startup chime using Web Audio API
 * Generates a clean, modern, cinematic intro chime without external asset dependencies
 */

class IntroAudioEngine {
  private ctx: AudioContext | null = null;

  private initContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playIntroChime(volume = 0.6): void {
    try {
      const ctx = this.initContext();
      const now = ctx.currentTime;

      // Master gain node
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(volume, now);
      masterGain.connect(ctx.destination);

      // Low warm drone / sub-bass foundation (C2 65.4Hz -> G2 98Hz)
      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(65.41, now);
      subOsc.frequency.exponentialRampToValueAtTime(98.0, now + 1.2);

      subGain.gain.setValueAtTime(0, now);
      subGain.gain.linearRampToValueAtTime(0.4, now + 0.15);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);

      subOsc.connect(subGain);
      subGain.connect(masterGain);

      subOsc.start(now);
      subOsc.stop(now + 2.7);

      // Cinematic Chord Arpeggio Notes: [C4, G4, C5, E5, B5]
      const notes = [
        { freq: 261.63, time: 0.00, dur: 2.2, type: 'triangle' as OscillatorType }, // C4
        { freq: 392.00, time: 0.12, dur: 2.0, type: 'sine' as OscillatorType },     // G4
        { freq: 523.25, time: 0.24, dur: 2.1, type: 'triangle' as OscillatorType }, // C5
        { freq: 659.25, time: 0.38, dur: 2.3, type: 'sine' as OscillatorType },     // E5
        { freq: 987.77, time: 0.52, dur: 2.5, type: 'sine' as OscillatorType },     // B5 (bright sparkle)
        { freq: 1046.50, time: 0.65, dur: 2.8, type: 'triangle' as OscillatorType } // C6 (climax bell)
      ];

      notes.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = note.type;
        osc.frequency.setValueAtTime(note.freq, now + note.time);

        // Soft shimmer vibrato
        const vibrato = ctx.createOscillator();
        const vibratoGain = ctx.createGain();
        vibrato.frequency.value = 5.5; // 5.5 Hz vibrato
        vibratoGain.gain.value = 3.5;
        vibrato.connect(osc.frequency);
        vibrato.start(now + note.time);
        vibrato.stop(now + note.time + note.dur);

        // Envelope
        gain.gain.setValueAtTime(0, now + note.time);
        gain.gain.linearRampToValueAtTime(0.28, now + note.time + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.time + note.dur);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now + note.time);
        osc.stop(now + note.time + note.dur + 0.1);
      });

      // High Shimmer Chime (Sparkle noise-like filtered bell)
      const sparkleOsc = ctx.createOscillator();
      const sparkleGain = ctx.createGain();
      sparkleOsc.type = 'sine';
      sparkleOsc.frequency.setValueAtTime(1318.51, now + 0.7); // E6
      sparkleGain.gain.setValueAtTime(0, now + 0.7);
      sparkleGain.gain.linearRampToValueAtTime(0.18, now + 0.75);
      sparkleGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

      sparkleOsc.connect(sparkleGain);
      sparkleGain.connect(masterGain);
      sparkleOsc.start(now + 0.7);
      sparkleOsc.stop(now + 2.6);

    } catch (err) {
      console.warn('Audio autoplay prevented or unsupported:', err);
    }
  }
}

export const introAudio = new IntroAudioEngine();
