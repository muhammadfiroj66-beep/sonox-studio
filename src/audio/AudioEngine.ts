import { MixerTrack, RemixStyle } from '../types';

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private trackGains: GainNode[] = [];
  private uploadedBuffer: AudioBuffer | null = null;
  private uploadedSource: AudioBufferSourceNode | null = null;

  // Optional generated fal.ai studio beat stem on Track 2
  private beatStemBuffer: AudioBuffer | null = null;
  private beatStemSource: AudioBufferSourceNode | null = null;

  private vocalEnhanceEnabled = true;
  private preservePitchEnabled = true;

  private isPlaying = false;
  private currentStep = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private bpm = 104;
  private style: RemixStyle = 'Bollywood DJ Remix';
  private tracks: MixerTrack[] = [];
  private startTimestamp = 0;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;

      // Soft brickwall limiter prevents digital clipping/distortion across 4-track / 6-track mix
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-4, this.ctx.currentTime);
      this.limiter.knee.setValueAtTime(8, this.ctx.currentTime);
      this.limiter.ratio.setValueAtTime(12, this.ctx.currentTime);
      this.limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.limiter.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.trackGains = Array.from({ length: 6 }, () => {
        const g = this.ctx!.createGain();
        g.connect(this.masterGain!);
        return g;
      });
      this.syncTrackGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public async loadAudioBlob(blob: Blob): Promise<{ duration: number; peaks: number[] }> {
    this.ensureContext();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await this.ctx!.decodeAudioData(arrayBuffer);
    this.uploadedBuffer = decoded;
    if (this.isPlaying) {
      this.restartUploadedSource();
    }
    return {
      duration: decoded.duration,
      peaks: computeWaveformPeaks(decoded, 44),
    };
  }

  public async loadAudioFromUrl(url: string): Promise<{ duration: number; peaks: number[] }> {
    this.ensureContext();
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Could not fetch audio stream.');
    }
    const arrayBuffer = await res.arrayBuffer();
    const decoded = await this.ctx!.decodeAudioData(arrayBuffer);
    this.uploadedBuffer = decoded;
    if (this.isPlaying) {
      this.restartUploadedSource();
    }
    return {
      duration: decoded.duration,
      peaks: computeWaveformPeaks(decoded, 44),
    };
  }

  public async loadBeatStemFromUrl(url: string): Promise<number> {
    this.ensureContext();
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error('Could not fetch generated beat stem.');
    }
    const arrayBuffer = await res.arrayBuffer();
    const decoded = await this.ctx!.decodeAudioData(arrayBuffer);
    this.beatStemBuffer = decoded;
    if (this.isPlaying) {
      this.restartBeatStemSource();
    }
    return decoded.duration;
  }

  public clearBeatStem() {
    this.stopBeatStemSource();
    this.beatStemBuffer = null;
  }

  public hasBeatStem(): boolean {
    return this.beatStemBuffer !== null;
  }

  public clearUploadedAudio() {
    this.stopUploadedSource();
    this.uploadedBuffer = null;
  }

  public hasUploadedAudio(): boolean {
    return this.uploadedBuffer !== null;
  }

  public getDurationSec(): number {
    return Math.max(
      this.uploadedBuffer?.duration ?? 0,
      this.beatStemBuffer?.duration ?? 0
    );
  }

  public setVocalEnhance(enabled: boolean) {
    this.vocalEnhanceEnabled = enabled;
    if (this.isPlaying && this.uploadedBuffer) {
      this.restartUploadedSource();
    }
  }

  public setPreservePitch(enabled: boolean) {
    this.preservePitchEnabled = enabled;
    if (this.isPlaying && this.uploadedBuffer) {
      this.restartUploadedSource();
    }
  }

  public updateTracks(tracks: MixerTrack[]) {
    this.tracks = tracks;
    this.syncTrackGains();
  }

  public setBpm(bpm: number) {
    this.bpm = Math.max(60, Math.min(160, bpm));
  }

  public setStyle(style: RemixStyle) {
    this.style = style;
  }

  private syncTrackGains() {
    if (!this.ctx || this.trackGains.length === 0) return;
    const anySolo = this.tracks.some((t) => t.solo);
    this.tracks.forEach((t, idx) => {
      const gainNode = this.trackGains[idx];
      if (!gainNode) return;
      const audible = anySolo ? t.solo && !t.muted : !t.muted;
      const target = audible ? (t.value / 100) * 0.78 : 0;
      gainNode.gain.setTargetAtTime(target, this.ctx!.currentTime, 0.02);
    });
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getPlaybackTimeSec(): number {
    if (!this.isPlaying || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.startTimestamp);
  }

  public start() {
    this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentStep = 0;
    this.startTimestamp = this.ctx!.currentTime;
    this.nextNoteTime = this.ctx!.currentTime + 0.05;

    if (this.uploadedBuffer) {
      this.restartUploadedSource();
    }
    if (this.beatStemBuffer) {
      this.restartBeatStemSource();
    }

    this.timerId = window.setInterval(() => {
      this.scheduler();
    }, 25);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.stopUploadedSource();
    this.stopBeatStemSource();
    this.currentStep = 0;
  }

  private connectThroughVocalChain(
    ctx: BaseAudioContext,
    source: AudioNode,
    destination: AudioNode
  ) {
    if (!this.vocalEnhanceEnabled) {
      source.connect(destination);
      return;
    }

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 90;
    highpass.Q.value = 0.7;

    const mudCut = ctx.createBiquadFilter();
    mudCut.type = 'peaking';
    mudCut.frequency.value = 260;
    mudCut.gain.value = -3.0;
    mudCut.Q.value = 1.2;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 3200;
    presence.gain.value = 3.5;
    presence.Q.value = 1.0;

    const hissTamer = ctx.createBiquadFilter();
    hissTamer.type = 'lowpass';
    hissTamer.frequency.value = 13500;
    hissTamer.Q.value = 0.7;

    const vocalComp = ctx.createDynamicsCompressor();
    vocalComp.threshold.value = -18;
    vocalComp.knee.value = 12;
    vocalComp.ratio.value = 4;
    vocalComp.attack.value = 0.008;
    vocalComp.release.value = 0.18;

    const makeup = ctx.createGain();
    makeup.gain.value = 1.15;

    source.connect(highpass);
    highpass.connect(mudCut);
    mudCut.connect(presence);
    presence.connect(hissTamer);
    hissTamer.connect(vocalComp);
    vocalComp.connect(makeup);
    makeup.connect(destination);
  }

  private restartUploadedSource() {
    this.stopUploadedSource();
    if (!this.ctx || !this.uploadedBuffer || !this.trackGains[0]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.uploadedBuffer;
    src.playbackRate.value = this.preservePitchEnabled ? 1.0 : 1.02;
    src.loop = true;
    this.connectThroughVocalChain(this.ctx, src, this.trackGains[0]);
    src.start(0);
    this.uploadedSource = src;
  }

  private stopUploadedSource() {
    if (this.uploadedSource) {
      try {
        this.uploadedSource.stop();
        this.uploadedSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.uploadedSource = null;
    }
  }

  private restartBeatStemSource() {
    this.stopBeatStemSource();
    if (!this.ctx || !this.beatStemBuffer || !this.trackGains[1]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.beatStemBuffer;
    src.loop = true;
    src.connect(this.trackGains[1]);
    src.start(0);
    this.beatStemSource = src;
  }

  private stopBeatStemSource() {
    if (this.beatStemSource) {
      try {
        this.beatStemSource.stop();
        this.beatStemSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.beatStemSource = null;
    }
  }

  private scheduler() {
    if (!this.ctx || !this.isPlaying) return;
    const secondsPer16th = 60 / this.bpm / 4;
    while (this.nextNoteTime < this.ctx.currentTime + 0.12) {
      this.scheduleStep(this.ctx, this.trackGains, this.currentStep, this.nextNoteTime);
      this.nextNoteTime += secondsPer16th;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  private scheduleStep(
    ctx: BaseAudioContext,
    gains: GainNode[],
    step: number,
    time: number
  ) {
    if (!this.uploadedBuffer && gains[0]) {
      const leadNotes = [293.66, 0, 329.63, 349.23, 0, 440, 0, 392, 349.23, 0, 329.63, 0, 293.66, 0, 261.63, 0];
      const freq = leadNotes[step];
      if (freq > 0) {
        this.triggerTone(ctx, gains[0], freq, time, 0.22, 'triangle', 0.22);
      }
    }

    if (!this.beatStemBuffer && gains[1]) {
      const isKick =
        this.style === 'Trap' || this.style === 'Desi Hip-Hop/Rap'
          ? step === 0 || step === 6 || step === 10
          : step % 4 === 0;
      const isSnare = step === 4 || step === 12;
      const isHat =
        step % 2 === 1 || ((this.style === 'Trap' || this.style === 'Desi Hip-Hop/Rap') && step === 14);

      if (isKick) this.triggerKick(ctx, gains[1], time);
      if (isSnare) this.triggerSnare(ctx, gains[1], time);
      if (isHat) this.triggerHat(ctx, gains[1], time);
    }

    if (gains[2]) {
      const bassNotes = [73.42, 0, 73.42, 0, 87.31, 0, 82.41, 0, 73.42, 0, 65.41, 0, 82.41, 0, 98.0, 0];
      const bassFreq = bassNotes[step];
      if (bassFreq > 0) {
        this.triggerTone(ctx, gains[2], bassFreq, time, 0.26, 'sine', 0.34);
      }
      if (
        (this.style === 'Bollywood DJ Remix' ||
          this.style === 'Acoustic Film' ||
          this.style === 'Desi Hip-Hop/Rap') &&
        (step === 2 || step === 6 || step === 10 || step === 14)
      ) {
        this.triggerTabla(ctx, gains[2], time, step === 2 || step === 10);
      }
    }

    if (gains[3] && step % 4 === 0) {
      const chordRoots = [293.66, 349.23, 261.63, 329.63];
      const root = chordRoots[Math.floor(step / 4) % 4];
      const wave: OscillatorType = this.style === 'Acoustic Film' ? 'sine' : 'triangle';
      this.triggerFilteredChord(ctx, gains[3], root, time, 0.45, wave);
    }

    if (gains[4] && step === 0) {
      this.triggerTone(ctx, gains[4], 220, time, 1.35, 'sine', 0.14);
      this.triggerTone(ctx, gains[4], 329.63, time, 1.35, 'sine', 0.11);
    }

    if (gains[5] && (step === 7 || step === 15)) {
      this.triggerTone(ctx, gains[5], 880, time, 0.18, 'sine', 0.08);
    }
  }

  private triggerKick(ctx: BaseAudioContext, dest: AudioNode, time: number) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.13);
    gain.gain.setValueAtTime(0.65, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private triggerSnare(ctx: BaseAudioContext, dest: AudioNode, time: number) {
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + 0.12);
  }

  private triggerHat(ctx: BaseAudioContext, dest: AudioNode, time: number) {
    const bufferSize = Math.floor(ctx.sampleRate * 0.035);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(time);
    noise.stop(time + 0.045);
  }

  private triggerTabla(ctx: BaseAudioContext, dest: AudioNode, time: number, high: boolean) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = high ? 310 : 175;
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(high ? 240 : 120, time + 0.11);
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private triggerTone(
    ctx: BaseAudioContext,
    dest: AudioNode,
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    level: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerFilteredChord(
    ctx: BaseAudioContext,
    dest: AudioNode,
    rootFreq: number,
    time: number,
    duration: number,
    type: OscillatorType
  ) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1050, time);
    filter.connect(dest);

    [rootFreq, rootFreq * 1.189, rootFreq * 1.498].forEach((freq) => {
      this.triggerTone(ctx, filter, freq, time, duration, type, 0.075);
    });
  }

  public async exportMasterWav(durationSec?: number, targetSampleRate = 44100): Promise<Blob> {
    const longestBuffer = Math.max(
      this.uploadedBuffer?.duration ?? 0,
      this.beatStemBuffer?.duration ?? 0
    );
    const renderDuration =
      longestBuffer > 0
        ? Math.max(1, Math.ceil(longestBuffer))
        : Math.max(8, durationSec ?? 30);

    const offline = new OfflineAudioContext(2, Math.floor(targetSampleRate * renderDuration), targetSampleRate);

    const master = offline.createGain();
    master.gain.value = 0.78;

    const limiter = offline.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;

    master.connect(limiter);
    limiter.connect(offline.destination);

    const anySolo = this.tracks.some((t) => t.solo);
    const gains = Array.from({ length: 6 }, (_, idx) => {
      const t = this.tracks[idx];
      const g = offline.createGain();
      const audible = t ? (anySolo ? t.solo && !t.muted : !t.muted) : false;
      g.gain.value = audible ? (t.value / 100) * 0.78 : 0;
      g.connect(master);
      return g;
    });

    if (this.uploadedBuffer && gains[0]) {
      const src = offline.createBufferSource();
      src.buffer = this.uploadedBuffer;
      src.loop = true;
      src.playbackRate.value = this.preservePitchEnabled ? 1.0 : 1.02;
      this.connectThroughVocalChain(offline, src, gains[0]);
      src.start(0);
    }

    if (this.beatStemBuffer && gains[1]) {
      const beatSrc = offline.createBufferSource();
      beatSrc.buffer = this.beatStemBuffer;
      beatSrc.loop = true;
      beatSrc.connect(gains[1]);
      beatSrc.start(0);
    }

    const secondsPer16th = 60 / this.bpm / 4;
    let time = 0.02;
    let step = 0;
    while (time < renderDuration - 0.1) {
      this.scheduleStep(offline, gains, step, time);
      time += secondsPer16th;
      step = (step + 1) % 16;
    }

    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered);
  }

  public async exportMixDataUri(maxDurationSec = 90): Promise<string> {
    const fullDur = this.getDurationSec();
    const targetDur = fullDur > 0 ? Math.min(Math.ceil(fullDur), maxDurationSec) : 30;
    const blob = await this.renderSegmentWav(0, targetDur, 16000);
    return blobToDataUri(blob);
  }

  public async exportCleanVocalSegmentDataUri(startSec: number, durationSec: number): Promise<string> {
    const blob = await this.renderSegmentWav(startSec, durationSec, 16000);
    return blobToDataUri(blob);
  }

  private async renderSegmentWav(startSec: number, durationSec: number, sampleRate = 16000): Promise<Blob> {
    const segLen = Math.max(2, Math.ceil(durationSec));
    const offline = new OfflineAudioContext(1, Math.floor(sampleRate * segLen), sampleRate);

    const master = offline.createGain();
    master.gain.value = 0.82;
    master.connect(offline.destination);

    if (this.uploadedBuffer) {
      const src = offline.createBufferSource();
      src.buffer = this.uploadedBuffer;
      src.loop = true;
      src.playbackRate.value = this.preservePitchEnabled ? 1.0 : 1.02;
      this.connectThroughVocalChain(offline, src, master);
      const offset = startSec % Math.max(1, this.uploadedBuffer.duration);
      src.start(0, offset);
    } else {
      const g = offline.createGain();
      g.gain.value = 0.7;
      g.connect(master);
      const secondsPer16th = 60 / this.bpm / 4;
      let t = 0.02;
      let step = 0;
      while (t < segLen - 0.1) {
        this.scheduleStep(offline, [g, g, g, g, g, g], step, t);
        t += secondsPer16th;
        step = (step + 1) % 16;
      }
    }

    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered);
  }

  public async stitchAudioUrlsToWavBlob(urls: string[]): Promise<Blob> {
    this.ensureContext();
    const buffers: AudioBuffer[] = [];
    for (const url of urls) {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to fetch generated audio segment.');
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx!.decodeAudioData(arr);
      buffers.push(decoded);
    }
    if (buffers.length === 0) {
      throw new Error('No audio segments to stitch.');
    }

    const sampleRate = buffers[0].sampleRate;
    const channels = Math.max(1, ...buffers.map((b) => b.numberOfChannels));
    const totalFrames = buffers.reduce((sum, b) => sum + b.length, 0);
    const offline = new OfflineAudioContext(channels, totalFrames, sampleRate);

    let offsetSamples = 0;
    for (const buf of buffers) {
      const src = offline.createBufferSource();
      src.buffer = buf;
      src.connect(offline.destination);
      src.start(offsetSamples / sampleRate);
      offsetSamples += buf.length;
    }

    const combined = await offline.startRendering();
    return audioBufferToWavBlob(combined);
  }
}

function computeWaveformPeaks(buffer: AudioBuffer, buckets: number): number[] {
  const data = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(data.length / buckets));
  const peaks: number[] = [];
  for (let i = 0; i < buckets; i++) {
    let max = 0;
    const start = i * blockSize;
    const end = Math.min(data.length, start + blockSize);
    for (let j = start; j < end; j += Math.max(1, Math.floor(blockSize / 32))) {
      const abs = Math.abs(data[j]);
      if (abs > max) max = abs;
    }
    peaks.push(Math.max(0.14, Math.min(1, max * 1.35)));
  }
  return peaks;
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode audio buffer.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob.'));
    reader.readAsDataURL(blob);
  });
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const arrayBuffer = new ArrayBuffer(length);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + buffer.length * numChannels * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, buffer.length * numChannels * 2, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}
