"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Zero-dependency Web Audio API synthesized champagne cork POP + bubbly FIZZ!
 */
export function playChampagnePopSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Cork POP transient (pitch sweep: 170Hz -> 520Hz -> 65Hz)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(540, now + 0.022);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.11);

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.65, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // 2. Pop air-burst transient (bandpass noise)
    const burstLen = Math.floor(ctx.sampleRate * 0.12);
    const burstBuffer = ctx.createBuffer(1, burstLen, ctx.sampleRate);
    const burstData = burstBuffer.getChannelData(0);
    for (let i = 0; i < burstLen; i++) {
      burstData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.022));
    }

    const burst = ctx.createBufferSource();
    burst.buffer = burstBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(1150, now);
    bandpass.Q.setValueAtTime(1.1, now);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.55, now);
    burstGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    burst.connect(bandpass);
    bandpass.connect(burstGain);
    burstGain.connect(ctx.destination);
    burst.start(now);

    // 3. Sparkling champagne fizz (highpass white noise decaying over 1.5s)
    const fizzStart = now + 0.04;
    const fizzDuration = 1.55;
    const fizzLen = Math.floor(ctx.sampleRate * fizzDuration);
    const fizzBuffer = ctx.createBuffer(1, fizzLen, ctx.sampleRate);
    const fizzData = fizzBuffer.getChannelData(0);
    for (let i = 0; i < fizzLen; i++) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.52));
      fizzData[i] = (Math.random() * 2 - 1) * env;
    }

    const fizz = ctx.createBufferSource();
    fizz.buffer = fizzBuffer;

    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.setValueAtTime(3200, fizzStart);

    const fizzGain = ctx.createGain();
    fizzGain.gain.setValueAtTime(0.001, fizzStart);
    fizzGain.gain.linearRampToValueAtTime(0.14, fizzStart + 0.06);
    fizzGain.gain.exponentialRampToValueAtTime(0.001, fizzStart + fizzDuration);

    fizz.connect(highpass);
    highpass.connect(fizzGain);
    fizzGain.connect(ctx.destination);
    fizz.start(fizzStart);

    // 4. Randomized bubbly sparkle pings
    for (let b = 0; b < 12; b++) {
      const t = fizzStart + 0.08 + Math.random() * 1.1;
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = "sine";
      const startFreq = 1900 + Math.random() * 2300;
      bOsc.frequency.setValueAtTime(startFreq, t);
      bOsc.frequency.exponentialRampToValueAtTime(startFreq * 1.35, t + 0.04);

      bGain.gain.setValueAtTime(0.0001, t);
      bGain.gain.linearRampToValueAtTime(0.025, t + 0.006);
      bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(t);
      bOsc.stop(t + 0.06);
    }
  } catch {
    // Autoplay or AudioContext restrictions safely ignored
  }
}
