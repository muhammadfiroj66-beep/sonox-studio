import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  AudioLines,
  Check,
  CheckCircle2,
  Coins,
  Disc3,
  Download,
  Drum,
  Guitar,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Settings,
  Upload,
  Zap,
} from 'lucide-react';
import { StudioAudioEngine } from '../audio/AudioEngine';
import { MixerTrack, RemixStyle, SavedProject, TrackMode } from '../types';
import { downloadMediaAsset, runFalGeneration } from '../utils/falClient';

interface StudioMixerScreenProps {
  onBack: () => void;
  credits: number;
  onDeductCredits: (amount: number) => void;
  onOpenSettings: () => void;
  falKey: string;
  audioEngine: StudioAudioEngine;
  uploadedFileName: string;
  uploadedDurationLabel: string;
  waveformPeaks: number[];
  onTriggerAudioUpload: () => void;
  isRecording: boolean;
  onToggleRecord: () => void;
  tracks: MixerTrack[];
  trackMode: TrackMode;
  onTrackModeChange: (mode: TrackMode) => void;
  onUpdateTrackValue: (id: number, val: number) => void;
  onToggleMute: (id: number) => void;
  onToggleSolo: (id: number) => void;
  remixStyle: RemixStyle;
  onRemixStyleChange: (style: RemixStyle) => void;
  bpm: number;
  instructions: string;
  onInstructionsChange: (val: string) => void;
  onSaveProject: (project: SavedProject) => void;
  onNotify: (title: string, detail: string) => void;
}

const SLIDER_STYLES: Record<
  MixerTrack['color'],
  { iconBg: string; iconColor: string; fill: string; thumb: string; glow: string; pct: string }
> = {
  purple: {
    iconBg: 'bg-purple-500/20 border-purple-400/30',
    iconColor: 'text-purple-300',
    fill: '#A855F7',
    thumb: '#C084FC',
    glow: 'rgba(168,85,247,0.7)',
    pct: 'text-purple-300',
  },
  amber: {
    iconBg: 'bg-amber-500/20 border-amber-400/30',
    iconColor: 'text-amber-300',
    fill: '#F59E0B',
    thumb: '#FBBF24',
    glow: 'rgba(245,158,11,0.7)',
    pct: 'text-amber-300',
  },
  cyan: {
    iconBg: 'bg-cyan-500/20 border-cyan-400/30',
    iconColor: 'text-cyan-300',
    fill: '#22D3EE',
    thumb: '#67E8F9',
    glow: 'rgba(34,211,238,0.7)',
    pct: 'text-cyan-300',
  },
  pink: {
    iconBg: 'bg-fuchsia-500/20 border-fuchsia-400/30',
    iconColor: 'text-fuchsia-300',
    fill: '#EC4899',
    thumb: '#F472B6',
    glow: 'rgba(236,72,153,0.7)',
    pct: 'text-fuchsia-300',
  },
  emerald: {
    iconBg: 'bg-emerald-500/20 border-emerald-400/30',
    iconColor: 'text-emerald-300',
    fill: '#10B981',
    thumb: '#34D399',
    glow: 'rgba(16,185,129,0.7)',
    pct: 'text-emerald-300',
  },
  indigo: {
    iconBg: 'bg-indigo-500/20 border-indigo-400/30',
    iconColor: 'text-indigo-300',
    fill: '#6366F1',
    thumb: '#818CF8',
    glow: 'rgba(99,102,241,0.7)',
    pct: 'text-indigo-300',
  },
};

export const StudioMixerScreen: React.FC<StudioMixerScreenProps> = ({
  onBack,
  credits,
  onDeductCredits,
  onOpenSettings,
  falKey,
  audioEngine,
  uploadedFileName,
  uploadedDurationLabel,
  waveformPeaks,
  onTriggerAudioUpload,
  isRecording,
  onToggleRecord,
  tracks,
  trackMode,
  onTrackModeChange,
  onUpdateTrackValue,
  onToggleMute,
  onToggleSolo,
  remixStyle,
  onRemixStyleChange,
  bpm,
  instructions,
  onInstructionsChange,
  onSaveProject,
  onNotify,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [preservePitch, setPreservePitch] = useState(true);
  const [autoTuneClean, setAutoTuneClean] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExportingWav, setIsExportingWav] = useState(false);
  const [falQueueStatus, setFalQueueStatus] = useState<string | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [generatedTitle, setGeneratedTitle] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsFalKey, setNeedsFalKey] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [playProgress, setPlayProgress] = useState(0);

  useEffect(() => {
    audioEngine.updateTracks(tracks);
  }, [audioEngine, tracks]);

  useEffect(() => {
    audioEngine.setStyle(remixStyle);
  }, [audioEngine, remixStyle]);

  useEffect(() => {
    audioEngine.setBpm(bpm);
  }, [audioEngine, bpm]);

  useEffect(() => {
    audioEngine.setPreservePitch(preservePitch);
  }, [audioEngine, preservePitch]);

  useEffect(() => {
    audioEngine.setVocalEnhance(autoTuneClean);
  }, [audioEngine, autoTuneClean]);

  useEffect(() => {
    let timer: number | undefined;
    if (isPlaying) {
      timer = window.setInterval(() => {
        setPlayProgress((prev) => (prev + 1) % 44);
      }, 140);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
    };
  }, [audioEngine]);

  const togglePlay = () => {
    if (isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
    } else {
      audioEngine.start();
      setIsPlaying(true);
    }
  };

  const extractAudioUrl = (data: Record<string, unknown>): string => {
    const audioField = data.audio as { url?: string } | string | undefined;
    if (typeof audioField === 'string') return audioField;
    if (audioField && typeof audioField === 'object' && typeof audioField.url === 'string') {
      return audioField.url;
    }
    const audioFile = data.audio_file as { url?: string } | undefined;
    if (audioFile && typeof audioFile.url === 'string') return audioFile.url;
    throw new Error('No audio URL returned from fal.ai.');
  };

  const handleGenerateStudioSong = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setErrorMsg('Please connect your fal.ai API key in Settings before generating a Studio Song.');
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    setNeedsFalKey(false);
    setSuccessMsg(null);
    setFalQueueStatus('Cleaning vocal noise & preparing full studio arrangement...');

    try {
      const styleTags = [
        remixStyle,
        `${bpm} bpm`,
        `${trackMode} Studio`,
        preservePitch ? 'preserve original melody and rap flow strictly' : 'creative melody variation',
        autoTuneClean ? 'studio auto-tune, crystal clear vocal, noise-free, zero distortion' : 'natural vocal texture',
        instructions.trim(),
      ]
        .filter(Boolean)
        .join(', ');

      const uploadedSec = audioEngine.getDurationSec();
      let finalAudioUrl = '';

      if (audioEngine.hasUploadedAudio()) {
        // Match FULL duration of uploaded audio (unlimited length via sequential 90s chained segments)
        const totalSec = Math.max(10, Math.ceil(uploadedSec));
        const segmentLen = 90;
        const segmentCount = Math.max(1, Math.ceil(totalSec / segmentLen));
        const segmentUrls: string[] = [];

        for (let idx = 0; idx < segmentCount; idx++) {
          const start = idx * segmentLen;
          const dur = Math.min(segmentLen, totalSec - start);
          setFalQueueStatus(
            segmentCount > 1
              ? `Generating Audio Segment ${idx + 1} of ${segmentCount} (${dur}s)...`
              : `Building ${trackMode} remix around your vocal (${dur}s)...`
          );

          const cleanSegmentUri = await audioEngine.exportCleanVocalSegmentDataUri(start, dur);
          const segResult = await runFalGeneration({
            endpoint: 'fal-ai/ace-step/audio-to-audio',
            falKey,
            input: {
              audio_url: cleanSegmentUri,
              edit_mode: 'remix',
              original_tags: `${trackMode} clean vocal recording, ${bpm} bpm`,
              tags: styleTags,
              enable_safety_checker: true,
            },
            onStatus: (s) =>
              setFalQueueStatus(
                segmentCount > 1 ? `Segment ${idx + 1}/${segmentCount}: ${s}` : s
              ),
          });
          segmentUrls.push(extractAudioUrl(segResult));
        }

        if (segmentUrls.length === 1) {
          finalAudioUrl = segmentUrls[0];
        } else {
          setFalQueueStatus('Stitching full-length studio song...');
          const stitchedBlob = await audioEngine.stitchAudioUrlsToWavBlob(segmentUrls);
          finalAudioUrl = URL.createObjectURL(stitchedBlob);
        }
      } else {
        // Text-to-song with no artificial 30s cap
        const targetDur = 120;
        const result = await runFalGeneration({
          endpoint: 'fal-ai/ace-step',
          falKey,
          input: {
            tags: styleTags,
            lyrics: instructions.trim()
              ? `[verse]\n${instructions.trim()}\n[chorus]\n${instructions.trim()}`
              : '[inst]',
            duration: targetDur,
          },
          onStatus: setFalQueueStatus,
        });
        finalAudioUrl = extractAudioUrl(result);
      }

      const baseName = uploadedFileName.replace(/\.[^.]+$/, '');
      const title = `${baseName} · ${remixStyle}`;

      setGeneratedAudioUrl(finalAudioUrl);
      setGeneratedTitle(title);

      try {
        await audioEngine.loadBeatStemFromUrl(finalAudioUrl);
      } catch {
        // Remote audio still playable directly via <audio controls>
      }

      onDeductCredits(10);
      setSuccessMsg(`Generated "${title}" and saved to My Files!`);
      onNotify('Studio Song Ready', title);
      onSaveProject({
        id: `proj-studio-${Date.now()}`,
        category: audioEngine.hasUploadedAudio() ? 'remix' : 'song',
        title,
        subtitle: `${trackMode} · ${remixStyle} · ${bpm} BPM`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mediaKind: 'audio',
        mediaUrl: finalAudioUrl,
        bpm,
        style: remixStyle,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Studio Song generation failed.');
    } finally {
      setIsGenerating(false);
      setFalQueueStatus(null);
    }
  };

  const handleExportMasterWav = async () => {
    setIsExportingWav(true);
    setErrorMsg(null);
    try {
      const fullDuration = audioEngine.getDurationSec();
      const blob = await audioEngine.exportMasterWav(fullDuration > 0 ? fullDuration : 60);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = uploadedFileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `${safeName}_${remixStyle.replace(/[^a-zA-Z0-9]+/g, '_')}.wav`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessMsg('Full-length 16-bit WAV studio master exported cleanly.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'WAV export failed.');
    } finally {
      setIsExportingWav(false);
    }
  };

  const visibleTracks = trackMode === '4-Track' ? tracks.slice(0, 4) : tracks;

  const trackIcon = (id: number) => {
    if (id === 1) return Mic;
    if (id === 2) return Drum;
    if (id === 3) return Disc3;
    if (id === 4) return Keyboard;
    return Music;
  };

  const remixPills: { id: RemixStyle; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { id: 'Bollywood DJ Remix', label: 'Bollywood DJ Remix', icon: Zap },
    { id: 'Original Studio Master', label: 'Original Studio Master', icon: Music },
    { id: 'Acoustic Film', label: 'Acoustic Film', icon: Guitar },
    { id: 'Desi Hip-Hop/Rap', label: 'Desi Hip-Hop/Rap', icon: Mic },
    { id: 'Trap', label: 'Trap Beat', icon: Disc3 },
  ];

  return (
    <div className="min-h-screen bg-[#0D0B14] flex flex-col justify-between">
      {/* Top Bar */}
      <header className="px-4 pt-4 pb-3 flex items-center justify-between gap-2 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-9 h-9 rounded-full flex items-center justify-center text-gray-200 hover:bg-white/10 shrink-0"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-display text-[15px] font-bold text-white truncate">
            Studio Song &amp; DJ Remix
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="h-8 px-2.5 rounded-full bg-[#191529] border border-purple-500/40 flex items-center gap-1.5 text-xs font-semibold text-purple-100 shadow-[0_0_14px_rgba(168,85,247,0.22)]">
            <Coins size={13} className="text-amber-400" />
            <span className="tabular-nums">{credits} Credits</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            className="w-9 h-9 rounded-full bg-[#191529] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white relative"
          >
            <Settings size={16} />
            {falKey.trim().length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>
        </div>
      </header>

      {/* Main Scrollable Studio Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* YOUR ORIGINAL VOCAL & MELODY */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-gray-300">
              YOUR ORIGINAL VOCAL &amp; MELODY
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTriggerAudioUpload}
                className="h-7 px-2.5 rounded-full bg-[#1B162D] border border-purple-500/35 text-[11px] font-semibold text-purple-200 inline-flex items-center gap-1"
              >
                <Upload size={11} />
                <span>Upload</span>
              </button>
              <button
                type="button"
                onClick={onToggleRecord}
                className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1 ${
                  isRecording
                    ? 'bg-rose-500 border-rose-400 text-white animate-pulse'
                    : 'bg-[#1B162D] border-purple-500/35 text-purple-200'
                }`}
              >
                {isRecording ? <MicOff size={11} /> : <Mic size={11} />}
                <span>{isRecording ? 'Stop' : 'Rec'}</span>
              </button>
            </div>
          </div>

          <div className="p-[1.5px] rounded-2xl bg-gradient-to-br from-[#A855F7]/70 via-[#7C3AED]/40 to-[#EC4899]/70 shadow-[0_0_24px_rgba(168,85,247,0.2)]">
            <div className="rounded-[15px] bg-[#141022] p-3.5 space-y-3">
              {/* File Info + Play Button */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#221B3A] border border-white/10 flex items-center justify-center text-purple-300 shrink-0">
                    <AudioLines size={19} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {uploadedFileName}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-gray-400">
                      {uploadedDurationLabel} · Full Length
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause mix' : 'Play mix'}
                  className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shadow-[0_0_18px_rgba(168,85,247,0.55)] shrink-0"
                >
                  {isPlaying ? <Pause size={17} className="fill-white" /> : <Play size={17} className="fill-white ml-0.5" />}
                </button>
              </div>

              {/* Interactive Glowing Waveform Display */}
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Toggle waveform playback"
                className="w-full h-20 rounded-xl bg-[#0D0B14]/85 border border-white/[0.06] px-2.5 flex items-center justify-between gap-[2px] overflow-hidden"
              >
                {waveformPeaks.map((peak, idx) => {
                  const active = isPlaying && idx <= playProgress;
                  const heightPct = Math.round(Math.max(16, peak * 86));
                  return (
                    <span
                      key={idx}
                      style={{ height: `${heightPct}%` }}
                      className={`flex-1 rounded-full transition-colors duration-150 ${
                        active
                          ? 'bg-gradient-to-t from-purple-500 via-fuchsia-400 to-cyan-300 shadow-[0_0_8px_rgba(168,85,247,0.6)]'
                          : 'bg-gradient-to-t from-indigo-500/75 via-purple-400/80 to-sky-300/75'
                      }`}
                    />
                  );
                })}
              </button>

              {/* Toggleable Vocal Option Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreservePitch((prev) => !prev)}
                  className={`h-8 px-3 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border transition ${
                    preservePitch
                      ? 'bg-[#211A38] border-purple-400/60 text-purple-100'
                      : 'bg-[#171326] border-white/10 text-gray-400'
                  }`}
                >
                  <Check size={12} className={preservePitch ? 'text-purple-300' : 'text-gray-500'} />
                  <span>Preserve Original Tune &amp; Pitch</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoTuneClean((prev) => !prev)}
                  className={`h-8 px-3 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border transition ${
                    autoTuneClean
                      ? 'bg-[#172836] border-cyan-400/50 text-cyan-100'
                      : 'bg-[#171326] border-white/10 text-gray-400'
                  }`}
                >
                  <Check size={12} className={autoTuneClean ? 'text-cyan-300' : 'text-gray-500'} />
                  <span>Studio Auto-Tune &amp; Noise Clean</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4-TRACK / 6-TRACK STUDIO MIXER */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-gray-300">
              {trackMode.toUpperCase()} STUDIO MIXER
            </span>

            <div className="inline-flex items-center p-0.5 rounded-full bg-[#171326] border border-white/10">
              {(['4-Track', '6-Track'] as TrackMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onTrackModeChange(mode)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition ${
                    trackMode === mode
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {mode} Studio
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {visibleTracks.map((track) => {
              const Icon = trackIcon(track.id);
              const palette = SLIDER_STYLES[track.color];
              const displayPct = track.muted ? 0 : track.value;

              return (
                <div
                  key={track.id}
                  className="rounded-2xl bg-[#151124] border border-white/[0.08] px-3 py-2.5 flex items-center gap-2.5"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${palette.iconBg}`}
                  >
                    <Icon size={18} className={palette.iconColor} />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white truncate">
                        Track {track.id}: {track.name}
                      </span>
                      <span className={`text-xs font-mono tabular-nums font-bold ${palette.pct}`}>
                        {displayPct}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="hidden xs:flex items-center gap-[1.5px] h-4 w-14 shrink-0 opacity-65">
                        {[45, 80, 35, 95, 60, 40, 85, 50, 75, 40].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${h}%`, backgroundColor: palette.fill }}
                            className="w-[2px] rounded-full opacity-75"
                          />
                        ))}
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={displayPct}
                        onChange={(e) => onUpdateTrackValue(track.id, Number(e.target.value))}
                        aria-label={`Track ${track.id} volume`}
                        style={
                          {
                            '--thumb-color': palette.thumb,
                            '--thumb-glow': palette.glow,
                            background: `linear-gradient(to right, ${palette.fill} 0%, ${palette.fill} ${displayPct}%, rgba(255,255,255,0.12) ${displayPct}%, rgba(255,255,255,0.12) 100%)`,
                            borderRadius: '9999px',
                            height: '5px',
                          } as React.CSSProperties
                        }
                        className="sonox-slider w-full"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleMute(track.id)}
                      aria-label={`Mute Track ${track.id}`}
                      className={`w-7 h-7 rounded-md text-xs font-bold border transition ${
                        track.muted
                          ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                          : 'bg-[#1E1930] border-white/10 text-gray-300 hover:text-white'
                      }`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSolo(track.id)}
                      aria-label={`Solo Track ${track.id}`}
                      className={`w-7 h-7 rounded-md text-xs font-bold border transition ${
                        track.solo
                          ? 'bg-purple-500/35 border-purple-400 text-white'
                          : 'bg-[#1E1930] border-white/10 text-gray-300 hover:text-white'
                      }`}
                    >
                      S
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SELECT REMIX STYLE */}
        <section className="space-y-2.5">
          <span className="text-[11px] font-bold tracking-[0.08em] uppercase text-gray-300 block">
            SELECT REMIX STYLE
          </span>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {remixPills.map((pill) => {
              const Icon = pill.icon;
              const active = remixStyle === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onRemixStyleChange(pill.id)}
                  className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition ${
                    active
                      ? 'bg-[#221A34] border-amber-400/80 text-white shadow-[0_0_16px_rgba(245,158,11,0.28)]'
                      : 'bg-[#171326] border-white/10 text-gray-300 hover:text-white'
                  }`}
                >
                  <Icon
                    size={13}
                    className={active ? 'text-amber-400' : 'text-purple-300'}
                  />
                  <span>{pill.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Status / Errors */}
        {falQueueStatus && (
          <div className="p-3 rounded-xl bg-[#1A152B] border border-purple-500/35 text-xs text-purple-200 flex items-center gap-2">
            <Loader2 size={14} className="animate-spin text-fuchsia-400 shrink-0" />
            <span>{falQueueStatus}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 space-y-2">
            <div>{errorMsg}</div>
            {needsFalKey && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="h-8 px-3 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Settings size={12} />
                <span>Open Settings</span>
              </button>
            )}
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Primary CTA + WAV Export */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleGenerateStudioSong}
            disabled={isGenerating}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] hover:opacity-95 disabled:opacity-50 text-white text-sm font-bold shadow-[0_0_24px_rgba(168,85,247,0.45)] inline-flex items-center justify-center gap-2 transition"
          >
            {isGenerating && <Loader2 size={16} className="animate-spin" />}
            <span>
              {isGenerating
                ? 'Generating Studio Song...'
                : 'Generate Studio Song'}
            </span>
          </button>

          {generatedAudioUrl && (
            <div className="p-3.5 rounded-2xl bg-[#161224] border border-purple-500/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white truncate">
                  {generatedTitle || 'Generated Studio Master'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    downloadMediaAsset(
                      generatedAudioUrl,
                      `${(generatedTitle || 'sonox_song').replace(/[^a-z0-9]+/gi, '_')}.${generatedAudioUrl.startsWith('blob:') ? 'wav' : 'mp3'}`
                    )
                  }
                  className="h-8 px-3 rounded-lg bg-[#231C3B] border border-purple-400/40 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 shrink-0"
                >
                  <Download size={13} className="text-fuchsia-300" />
                  <span>Download</span>
                </button>
              </div>
              <audio controls src={generatedAudioUrl} className="w-full h-9" />
            </div>
          )}

          <button
            type="button"
            onClick={handleExportMasterWav}
            disabled={isExportingWav}
            className="w-full h-10 rounded-xl bg-[#161224] hover:bg-[#1E1930] border border-white/10 text-xs font-semibold text-gray-200 inline-flex items-center justify-center gap-2 transition"
          >
            {isExportingWav ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} className="text-purple-300" />}
            <span>{isExportingWav ? 'Rendering Full 16-bit WAV...' : 'Export Full-Length 16-bit WAV'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Remix Instructions Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleGenerateStudioSong();
        }}
        className="px-4 py-3 bg-[#120F1D] border-t border-white/[0.08] flex items-center gap-2"
      >
        <input
          type="text"
          value={instructions}
          onChange={(e) => onInstructionsChange(e.target.value)}
          placeholder="Add beat or remix instructions..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#1B162B] border border-purple-500/25 focus:border-purple-400 text-xs sm:text-sm text-white placeholder-gray-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={onToggleRecord}
          aria-label="Record vocal instruction"
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isRecording ? 'bg-rose-500 text-white' : 'hover:bg-white/10 text-gray-300'
          }`}
        >
          {isRecording ? <MicOff size={17} /> : <Mic size={17} />}
        </button>
        <button
          type="submit"
          disabled={isGenerating}
          aria-label="Generate with remix instructions"
          className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#EC4899] disabled:opacity-45 flex items-center justify-center text-white shrink-0"
        >
          <ArrowUp size={16} strokeWidth={2.5} />
        </button>
      </form>
    </div>
  );
};
