type SoundName =
  | 'clue'
  | 'correct'
  | 'neutral'
  | 'enemy'
  | 'assassin'
  | 'win'
  | 'turn';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSound(name: SoundName, muted: boolean): void {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (name) {
    case 'clue':
      playTone(ctx, 523.25, 0, 0.14, 'triangle', 0.08);
      playTone(ctx, 659.25, 0.09, 0.2, 'triangle', 0.08);
      break;
    case 'correct':
      playTone(ctx, 587.33, 0, 0.12, 'sine', 0.09);
      playTone(ctx, 880, 0.08, 0.22, 'sine', 0.09);
      break;
    case 'neutral':
      playTone(ctx, 320, 0, 0.18, 'triangle', 0.06);
      break;
    case 'enemy':
      playTone(ctx, 330, 0, 0.14, 'sawtooth', 0.05);
      playTone(ctx, 246.94, 0.1, 0.22, 'sawtooth', 0.05);
      break;
    case 'assassin':
      playTone(ctx, 220, 0, 0.22, 'sawtooth', 0.08);
      playTone(ctx, 164.81, 0.16, 0.28, 'sawtooth', 0.08);
      playTone(ctx, 110, 0.34, 0.45, 'sawtooth', 0.09);
      break;
    case 'win':
      playTone(ctx, 523.25, 0, 0.16, 'triangle', 0.09);
      playTone(ctx, 659.25, 0.11, 0.16, 'triangle', 0.09);
      playTone(ctx, 783.99, 0.22, 0.18, 'triangle', 0.09);
      playTone(ctx, 1046.5, 0.34, 0.38, 'triangle', 0.1);
      break;
    case 'turn':
      playTone(ctx, 440, 0, 0.12, 'sine', 0.05);
      break;
  }
}
