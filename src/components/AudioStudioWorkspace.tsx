import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Disc3,
  Download,
  Loader2,
  Mic2,
  Music,
  Pause,
  Play,
  Settings,
  Sliders,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { StudioAudioEngine } from '../audio/AudioEngine';
import { AudioModelId, MixerTrack, RemixArrangement, RemixStyle, SavedProject, TrackMode } from '../types';
import { downloadMediaAsset, runFalGeneration } from '../utils/falClient';

interface AudioStudioWorkspaceProps {
  audioEngine: StudioAudioEngine;
  uploadedFileName: string | null;
  uploadedDurationSec: number | null;
  onTriggerUpload: () => void;
  onClearUpload: () => void;
  tracks: MixerTrack[];
  trackMode: TrackMode;
  onTrackModeChange: (mode: TrackMode) => void;
  onUpdateTrackValue: (id: number, value: number) => void;
  onToggleMute: (id: number) => void;
  onToggleSolo: (id: number) => void;
  remixStyle: RemixStyle;
  onRemixStyleChange: (style: RemixStyle) => void;
  bpm: number;
  onBpmChange: (bpm: number) => void;
  credits: number;
  onDeductCredits: (amount: number) => void;
  onApplyArrangement: (plan: RemixArrangement) => void;
  lastArrangement: RemixArrangement | null;
  onNotify: (title: string, detail: string) => void;
  falKey: string;
  onOpenSettings: () => void;
  onSaveProject: (project: SavedProject) => void;
  initialPrompt?: string;
}

const REMIX_STYLES: RemixStyle[] = [
  'Bollywood DJ Remix',
  'Desi Hip-Hop/Rap',
  'Tabla & Film',
  'Trap',
  'Lo-Fi Acoustic',
  'Synthwave',
];

const AUDIO_MODELS: { id: AudioModelId; label: string }[] = [
  { id: 'fal-ai/ace-step', label: 'ACE-Step Studio' },
  { id: 'fal-ai/stable-audio-25/text-to-audio', label: 'Stable Audio 2.5' },
];

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
}

export const AudioStudioWorkspace: React.FC<AudioStudioWorkspaceProps> = ({
  audioEngine,
  uploadedFileName,
  uploadedDurationSec,
  onTriggerUpload,
  onClearUpload,
  tracks,
  trackMode,
  onTrackModeChange,
  onUpdateTrackValue,
  onToggleMute,
  onToggleSolo,
  remixStyle,
  onRemixStyleChange,
  bpm,
  onBpmChange,
  credits,
  onDeductCredits,
  onApplyArrangement,
  lastArrangement,
  onNotify,
  falKey,
  onOpenSettings,
  onSaveProject,
  initialPrompt,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [vocalEnhance, setVocalEnhance] = useState(true);
  const [audioModel, setAudioModel] = useState<AudioModelId>('fal-ai/ace-step');
  const [beatStemLoaded, setBeatStemLoaded] = useState<boolean>(audioEngine.hasBeatStem());
  const [songPrompt, setSongPrompt] = useState(initialPrompt || '');
  const [lyricsInput, setLyricsInput] = useState('');
  const [isBalancing, setIsBalancing] = useState(false);
  const [isGeneratingBeat, setIsGeneratingBeat] = useState(false);
  const [isGeneratingSong, setIsGeneratingSong] = useState(false);
  const [isGeneratingRemix, setIsGeneratingRemix] = useState(false);
  const [falQueueStatus, setFalQueueStatus] = useState<string | null>(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(null);
  const [generatedAudioTitle, setGeneratedAudioTitle] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [needsFalKey, setNeedsFalKey] = useState(false);
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialPrompt && !songPrompt) {
      setSongPrompt(initialPrompt);
    }
  }, [initialPrompt, songPrompt]);

  useEffect(() => {
    audioEngine.updateTracks(tracks);
  }, [audioEngine, tracks]);

  useEffect(() => {
    audioEngine.setBpm(bpm);
  }, [audioEngine, bpm]);

  useEffect(() => {
    audioEngine.setStyle(remixStyle);
  }, [audioEngine, remixStyle]);

  useEffect(() => {
    audioEngine.setVocalEnhance(vocalEnhance);
  }, [audioEngine, vocalEnhance]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [audioEngine]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      ctx.fillStyle = '#0D0D10';
      ctx.fillRect(0, 0, width, height);

      const analyser = audioEngine.getAnalyser();
      if (isPlaying && analyser) {
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);

        const barCount = 48;
        const barWidth = (width - 24) / barCount;
        for (let i = 0; i < barCount; i++) {
          const val = dataArray[Math.floor((i / barCount) * (bufferLength * 0.75))] / 255;
          const barHeight = Math.max(4, val * (height - 24));
          const x = 12 + i * barWidth;
          const y = height - 12 - barHeight;
          ctx.fillStyle = val > 0.65 ? '#E5A93C' : 'rgba(229, 169, 60, 0.55)';
          ctx.fillRect(x, y, Math.max(2, barWidth - 3), barHeight);
        }
        setElapsedSec(audioEngine.getPlaybackTimeSec());
      } else {
        const barCount = 48;
        const barWidth = (width - 24) / barCount;
        for (let i = 0; i < barCount; i++) {
          const x = 12 + i * barWidth;
          const staticH = 6 + ((i * 7) % 14);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.fillRect(x, height - 12 - staticH, Math.max(2, barWidth - 3), staticH);
        }
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [audioEngine, isPlaying]);

  const togglePlay = () => {
    if (isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
    } else {
      audioEngine.start();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    audioEngine.stop();
    setIsPlaying(false);
    setElapsedSec(0);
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

  const getStyleDescriptor = (style: RemixStyle): string => {
    switch (style) {
      case 'Bollywood DJ Remix':
        return 'Bollywood DJ Remix, dholki percussion, punchy club kick, crisp hi-hats, bright Indian melodic synth';
      case 'Desi Hip-Hop/Rap':
        return 'Desi Hip-Hop rap beat, tight 808 sub-bass, boom-bap snare, subtle sitar/sarangi plucks, clean vocal pocket';
      case 'Tabla & Film':
        return 'Cinematic Indian film score beat, acoustic tabla, deep upright bass, warm string pads, emotional percussion';
      case 'Trap':
        return 'Modern Trap beat, rolling hi-hats, deep 808 bass glide, snappy clap, dark atmospheric pluck';
      case 'Lo-Fi Acoustic':
        return 'Warm Lo-Fi acoustic groove, soft brushed drums, mellow Rhodes chords, gentle vinyl warmth';
      case 'Synthwave':
        return 'Analog Synthwave groove, lush retro pads, tight electronic snare, driving arpeggio bass';
    }
  };

  // Generate an instrumental studio beat around the user's original vocal recording (preserves melody & rap flow)
  const handleGenerateBeatAroundVoice = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setStatusError('Connect your fal.ai API key in Settings to generate a studio beat around your voice.');
      return;
    }

    setIsGeneratingBeat(true);
    setStatusError(null);
    setNeedsFalKey(false);
    setStatusSuccess(null);
    setFalQueueStatus('Designing instrumental beat around your vocals...');

    try {
      const styleDesc = getStyleDescriptor(remixStyle);
      const userDirection = songPrompt.trim() ? `, ${songPrompt.trim()}` : '';
      const durationSec = uploadedDurationSec ? Math.min(30, Math.max(15, Math.ceil(uploadedDurationSec))) : 25;

      const endpoint = audioModel;
      const input =
        endpoint === 'fal-ai/stable-audio-25/text-to-audio'
          ? {
              prompt: `Instrumental backing beat only, no lead vocals, ${styleDesc}, ${bpm} BPM, clean studio mix with wide space for lead vocals${userDirection}`,
              seconds_total: durationSec,
            }
          : {
              tags: `instrumental backing beat only, no vocals, ${styleDesc}, ${bpm} bpm, clean studio mix, balanced low end${userDirection}`,
              lyrics: '[inst]',
              duration: durationSec,
            };

      const result = await runFalGeneration({
        endpoint,
        falKey,
        input,
        onStatus: setFalQueueStatus,
      });

      const url = extractAudioUrl(result);
      const title = `${remixStyle} Beat (${bpm} BPM)`;

      setGeneratedAudioUrl(url);
      setGeneratedAudioTitle(title);

      try {
        await audioEngine.loadBeatStemFromUrl(url);
        setBeatStemLoaded(true);
        setStatusSuccess(
          `Generated "${title}" and loaded it onto Track 2 around your cleaned Track 1 vocals. Press Play Mix to audition!`
        );
      } catch {
        setStatusSuccess(`Generated "${title}" via fal.ai and saved to My Projects.`);
      }

      onDeductCredits(10);
      onNotify('Studio Beat Ready', title);
      onSaveProject({
        id: `proj-beat-${Date.now()}`,
        category: 'remix',
        title,
        subtitle: `Backing Beat · ${remixStyle} · ${bpm} BPM`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mediaKind: 'audio',
        mediaUrl: url,
        bpm,
        style: remixStyle,
      });
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Beat generation failed.');
    } finally {
      setIsGeneratingBeat(false);
      setFalQueueStatus(null);
    }
  };

  const handleGenerateStudioSong = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setStatusError('Connect your fal.ai API key in Settings to generate Studio Songs.');
      return;
    }
    setIsGeneratingSong(true);
    setStatusError(null);
    setNeedsFalKey(false);
    setStatusSuccess(null);
    setFalQueueStatus('Preparing song prompt...');

    try {
      const styleDesc = getStyleDescriptor(remixStyle);
      const direction = songPrompt.trim();

      const result =
        audioModel === 'fal-ai/stable-audio-25/text-to-audio'
          ? await runFalGeneration({
              endpoint: 'fal-ai/stable-audio-25/text-to-audio',
              falKey,
              input: {
                prompt: `${styleDesc}, ${bpm} BPM, mastered studio production, zero clipping${direction ? `, ${direction}` : ''}`,
                seconds_total: 30,
              },
              onStatus: setFalQueueStatus,
            })
          : await runFalGeneration({
              endpoint: 'fal-ai/ace-step',
              falKey,
              input: {
                tags: `${styleDesc}, ${bpm} bpm, studio master, crisp vocals, balanced dynamics${direction ? `, ${direction}` : ''}`,
                lyrics: lyricsInput.trim()
                  ? lyricsInput.trim()
                  : direction
                    ? `[verse]\n${direction}\n[chorus]\n${direction}`
                    : '[inst]',
                duration: 30,
              },
              onStatus: setFalQueueStatus,
            });

      const url = extractAudioUrl(result);
      const title = direction
        ? direction.slice(0, 48)
        : `${remixStyle} Track (${bpm} BPM)`;

      setGeneratedAudioUrl(url);
      setGeneratedAudioTitle(title);
      onDeductCredits(10);
      setStatusSuccess(`Generated "${title}" via fal.ai and saved to My Projects.`);
      onNotify('Studio Song Ready', title);
      onSaveProject({
        id: `proj-song-${Date.now()}`,
        category: 'song',
        title,
        subtitle: `${remixStyle} · ${bpm} BPM · fal.ai Studio Master`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mediaKind: 'audio',
        mediaUrl: url,
        bpm,
        style: remixStyle,
      });
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Studio Song generation failed.');
    } finally {
      setIsGeneratingSong(false);
      setFalQueueStatus(null);
    }
  };

  const handleGenerateTrackRemix = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setStatusError('Connect your fal.ai API key in Settings to generate a 4-Track / 6-Track Remix.');
      return;
    }
    setIsGeneratingRemix(true);
    setStatusError(null);
    setNeedsFalKey(false);
    setStatusSuccess(null);
    setFalQueueStatus(`Rendering ${trackMode} cleaned stems...`);

    try {
      const mixDataUri = await audioEngine.exportMixDataUri(10);
      const activeRoles = visibleTracks
        .filter((t) => !t.muted && t.value > 15)
        .map((t) => t.name)
        .join(', ');

      const styleDesc = getStyleDescriptor(remixStyle);
      const targetTags = [
        styleDesc,
        `${bpm} bpm`,
        `${trackMode} studio remix`,
        'preserve original vocal melody and rap flow, clean vocal clarity, zero distortion',
        songPrompt.trim(),
      ]
        .filter(Boolean)
        .join(', ');

      const result = await runFalGeneration({
        endpoint: 'fal-ai/ace-step/audio-to-audio',
        falKey,
        input: {
          audio_url: mixDataUri,
          edit_mode: 'remix',
          original_tags: `${trackMode} vocal and beat stem mix, ${activeRoles}, ${bpm} bpm`,
          tags: targetTags,
          ...(lyricsInput.trim() ? { lyrics: lyricsInput.trim() } : {}),
          enable_safety_checker: true,
        },
        onStatus: setFalQueueStatus,
      });

      const url = extractAudioUrl(result);
      const baseName = uploadedFileName ? uploadedFileName.replace(/\.[^.]+$/, '') : 'Console Mix';
      const title = `${baseName} (${remixStyle})`;

      setGeneratedAudioUrl(url);
      setGeneratedAudioTitle(title);
      onDeductCredits(10);
      setStatusSuccess(`Generated ${trackMode} remix "${title}" and saved to My Projects.`);
      onNotify(`${trackMode} Remix Ready`, title);
      onSaveProject({
        id: `proj-remix-${Date.now()}`,
        category: 'remix',
        title,
        subtitle: `${trackMode} · ${remixStyle} · ${bpm} BPM`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mediaKind: 'audio',
        mediaUrl: url,
        bpm,
        style: remixStyle,
      });
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Remix generation failed.');
    } finally {
      setIsGeneratingRemix(false);
      setFalQueueStatus(null);
    }
  };

  const handleLoadGeneratedIntoTrack = async (slot: 'vocal' | 'beat') => {
    if (!generatedAudioUrl) return;
    setStatusError(null);
    try {
      if (slot === 'vocal') {
        await audioEngine.loadAudioFromUrl(generatedAudioUrl);
        setStatusSuccess('Loaded generated audio into Track 1 (Lead).');
      } else {
        await audioEngine.loadBeatStemFromUrl(generatedAudioUrl);
        setBeatStemLoaded(true);
        setStatusSuccess('Loaded generated beat onto Track 2 around your vocals.');
      }
    } catch {
      setStatusError('Could not load remote audio into Web Audio buffer; use the inline player above.');
    }
  };

  const handleAutoBalance = async () => {
    if (credits < 10) {
      setStatusError('You need at least 10 credits to auto-balance the console.');
      return;
    }
    setIsBalancing(true);
    setStatusError(null);
    setStatusSuccess(null);

    try {
      const res = await fetch('/api/remix-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          style: remixStyle,
          trackMode,
          fileName: uploadedFileName || 'Synthesized Vocal Demo',
          prompt: songPrompt.trim() || `Balanced ${remixStyle} master mix`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate mix arrangement.');
      }

      onApplyArrangement(data);
      onDeductCredits(10);
      setStatusSuccess(`Balanced faders for "${data.title}" (${data.bpm} BPM, ${data.musicalKey}).`);
      onNotify('Faders Balanced', `${data.title} applied at ${data.bpm} BPM.`);
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Unable to balance faders.');
    } finally {
      setIsBalancing(false);
    }
  };

  const handleExportWav = async () => {
    setIsExporting(true);
    setStatusError(null);
    try {
      const blob = await audioEngine.exportMasterWav(8);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (uploadedFileName ? uploadedFileName.replace(/\.[^.]+$/, '') : 'sonox_master_mix')
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      a.download = `${safeName}_${bpm}bpm.wav`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusSuccess('Exported clean 16-bit WAV master with vocal EQ & limiting.');
      onNotify('WAV Exported', `${safeName}_${bpm}bpm.wav downloaded.`);
    } catch (err: unknown) {
      setStatusError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const visibleTracks = trackMode === '4-Track' ? tracks.slice(0, 4) : tracks;
  const isBusy = isGeneratingBeat || isGeneratingSong || isGeneratingRemix || isBalancing;

  return (
    <div className="space-y-6 pb-8">
      {/* Workspace Sub-Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F4F6]">
            Multi-Track Audio Studio
          </h1>
          <p className="text-xs sm:text-sm text-[#9E9EA8]">
            Clean phone vocals with studio EQ &amp; compression, generate beats around your voice via fal.ai, and export 16-bit WAV masters.
          </p>
        </div>

        {/* Segmented 4-Track / 6-Track Switch */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
          {(['4-Track', '6-Track'] as TrackMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onTrackModeChange(mode)}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                trackMode === mode
                  ? 'bg-[#E5A93C] text-[#0B0B0E]'
                  : 'text-[#9E9EA8] hover:text-[#F4F4F6]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-Column Console Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Transport, Vocal Clean Chain & fal.ai Engine */}
        <div className="lg:col-span-5 space-y-5">
          {/* Source Audio & Transport Card */}
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#8E8E98]">Track 1 Vocal / Rap Input</div>
                <div className="text-sm font-semibold text-[#F4F4F6] truncate">
                  {uploadedFileName || 'Built-in Vocal Motif (Upload phone audio)'}
                </div>
                {uploadedDurationSec !== null && (
                  <div className="text-xs font-mono tabular-nums text-[#9E9EA8] mt-0.5">
                    Duration: {formatTimecode(uploadedDurationSec)}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {uploadedFileName && (
                  <button
                    type="button"
                    onClick={onClearUpload}
                    aria-label="Remove uploaded audio"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#1C1C22] hover:bg-rose-950/60 border border-white/[0.08] text-[#9E9EA8] hover:text-rose-300 transition-colors"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E1E25] hover:bg-[#272730] border border-white/[0.1] text-xs font-semibold text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload size={15} className="text-[#E5A93C]" />
                  <span>{uploadedFileName ? 'Replace Vocal' : 'Upload Vocal / Rap'}</span>
                </button>
              </div>
            </div>

            {/* Vocal De-Noise & Clarity Chain Toggle */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0D0D10] border border-white/[0.08]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Mic2 size={16} className="text-[#E5A93C] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#F4F4F6] truncate">
                    Vocal De-Noise EQ &amp; Clarity
                  </div>
                  <div className="text-[11px] text-[#8E8E98] truncate">
                    90Hz rumble cut, 3.2kHz clarity, 4:1 studio comp
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVocalEnhance((prev) => !prev)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  vocalEnhance
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#1C1C22] border-white/[0.08] text-[#8E8E98]'
                }`}
              >
                {vocalEnhance ? 'Active' : 'Bypass'}
              </button>
            </div>

            {beatStemLoaded && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0D0D10] border border-[#E5A93C]/30">
                <div className="text-xs text-[#E4E4EA] truncate">
                  Track 2 loaded with fal.ai Studio Beat Stem
                </div>
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.clearBeatStem();
                    setBeatStemLoaded(false);
                  }}
                  className="text-xs font-medium text-[#E5A93C] hover:underline shrink-0"
                >
                  Reset to Synth Beat
                </button>
              </div>
            )}

            <div className="rounded-xl overflow-hidden border border-white/[0.08] bg-[#0D0D10]">
              <canvas
                ref={canvasRef}
                width={480}
                height={120}
                className="w-full h-28 block"
                aria-label="Live master audio spectrum visualizer"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                  <span>{isPlaying ? 'Pause Mix' : 'Play Mix'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop playback"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-[#D4D4DC] transition-colors"
                >
                  <Square size={15} />
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#D4D4DC]">
                <span>{formatTimecode(elapsedSec)}</span>
                <label className="flex items-center gap-1.5">
                  <span className="text-[#8E8E98]">BPM</span>
                  <input
                    type="number"
                    min={65}
                    max={155}
                    value={bpm}
                    onChange={(e) => onBpmChange(Number(e.target.value) || 104)}
                    className="w-16 px-2 py-1.5 rounded-md bg-[#0D0D10] border border-white/[0.1] text-center text-[#F4F4F6] focus:outline-none focus:border-[#E5A93C]"
                  />
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportWav}
              disabled={isExporting}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1C22] hover:bg-[#25252D] disabled:opacity-50 border border-white/[0.1] text-xs sm:text-sm font-semibold text-[#F4F4F6] transition-colors whitespace-nowrap"
            >
              {isExporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} className="text-[#E5A93C]" />}
              <span>{isExporting ? 'Rendering 16-bit WAV...' : 'Export 16-bit Master WAV'}</span>
            </button>
          </div>

          {/* fal.ai Studio Song & Beat Production Card */}
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#F4F4F6]">
                fal.ai Studio Production
              </h2>
              <span className={`text-xs font-medium ${falKey ? 'text-emerald-400' : 'text-[#8E8E98]'}`}>
                {falKey ? 'AI Studio Connected' : 'Key Required'}
              </span>
            </div>

            {/* Audio Model Selector */}
            <div className="space-y-1.5">
              <span className="text-xs text-[#9E9EA8] block">Audio Engine</span>
              <div className="grid grid-cols-2 gap-2">
                {AUDIO_MODELS.map((model) => (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => setAudioModel(model.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap truncate ${
                      audioModel === model.id
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C] text-[#F4F4F6]'
                        : 'bg-[#0D0D10] border-white/[0.08] text-[#9E9EA8] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {model.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs text-[#9E9EA8] block">Style &amp; Groove</span>
              <div className="flex flex-wrap gap-2">
                {REMIX_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onRemixStyleChange(style)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      remixStyle === style
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C] text-[#F4F4F6]'
                        : 'bg-[#0D0D10] border-white/[0.08] text-[#9E9EA8] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="song-direction-input" className="text-xs text-[#9E9EA8] block">
                Song / Beat Prompt
              </label>
              <input
                id="song-direction-input"
                type="text"
                value={songPrompt}
                onChange={(e) => setSongPrompt(e.target.value)}
                placeholder="e.g. Heavy dholak & punchy 808s around my Hindi rap verse"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0D0D10] border border-white/[0.1] text-sm text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="song-lyrics-input" className="text-xs text-[#9E9EA8] block">
                Lyrics (for full AI vocal song generation)
              </label>
              <textarea
                id="song-lyrics-input"
                rows={2}
                value={lyricsInput}
                onChange={(e) => setLyricsInput(e.target.value)}
                placeholder="[verse] Raat ke shehar mein... [chorus] Yeh awaaz rukegi nahi..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0D0D10] border border-white/[0.1] text-xs sm:text-sm text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none focus:border-[#E5A93C] resize-none"
              />
            </div>

            {/* Primary Beat-Around-Voice Button */}
            <button
              type="button"
              onClick={handleGenerateBeatAroundVoice}
              disabled={isBusy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] disabled:opacity-50 text-[#0B0B0E] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {isGeneratingBeat ? <Loader2 size={16} className="animate-spin" /> : <Mic2 size={16} />}
              <span>
                {isGeneratingBeat
                  ? 'Building Beat Around Voice...'
                  : 'Generate Beat Around My Voice'}
              </span>
            </button>

            {/* Studio Song & Full AI Remix Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleGenerateStudioSong}
                disabled={isBusy}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E1E25] hover:bg-[#272730] disabled:opacity-50 border border-white/[0.12] text-[#F4F4F6] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {isGeneratingSong ? <Loader2 size={15} className="animate-spin text-[#E5A93C]" /> : <Music size={15} className="text-[#E5A93C]" />}
                <span>{isGeneratingSong ? 'Generating Song...' : 'Generate Studio Song'}</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateTrackRemix}
                disabled={isBusy}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E1E25] hover:bg-[#272730] disabled:opacity-50 border border-[#E5A93C]/40 text-[#F4F4F6] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {isGeneratingRemix ? <Loader2 size={15} className="animate-spin text-[#E5A93C]" /> : <Disc3 size={15} className="text-[#E5A93C]" />}
                <span>{isGeneratingRemix ? 'Remixing Stems...' : `${trackMode} AI Remix`}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleAutoBalance}
              disabled={isBusy}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1C1C22] hover:bg-[#25252D] disabled:opacity-50 border border-white/[0.08] text-xs font-medium text-[#D4D4DC] transition-colors whitespace-nowrap"
            >
              {isBalancing ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} className="text-[#E5A93C]" />}
              <span>{isBalancing ? 'Optimizing Faders...' : 'Auto-Balance Console Faders (10 credits)'}</span>
            </button>

            {falQueueStatus && (
              <div className="p-3 rounded-lg bg-[#0D0D10] border border-white/[0.08] text-xs text-[#D4D4DC] flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-[#E5A93C] shrink-0" />
                <span>{falQueueStatus}</span>
              </div>
            )}

            {statusError && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 space-y-2">
                <div>{statusError}</div>
                {needsFalKey && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5A93C] text-[#0B0B0E] font-semibold text-xs"
                  >
                    <Settings size={13} />
                    <span>Open Settings</span>
                  </button>
                )}
              </div>
            )}

            {statusSuccess && (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                <span>{statusSuccess}</span>
              </div>
            )}

            {generatedAudioUrl && (
              <div className="p-4 rounded-xl bg-[#0D0D10] border border-[#E5A93C]/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F4F4F6] truncate">
                    {generatedAudioTitle || 'Generated Audio'}
                  </span>
                  <span className="text-[11px] text-[#E5A93C] shrink-0">Saved to My Projects</span>
                </div>
                <audio controls src={generatedAudioUrl} className="w-full h-10" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadGeneratedIntoTrack('beat')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] whitespace-nowrap"
                  >
                    Load as Track 2 Beat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadGeneratedIntoTrack('vocal')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] whitespace-nowrap"
                  >
                    Load into Track 1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadMediaAsset(
                        generatedAudioUrl,
                        `${(generatedAudioTitle || 'sonox_audio').replace(/[^a-z0-9]+/gi, '_')}.mp3`
                      )
                    }
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] whitespace-nowrap"
                  >
                    <Download size={13} className="text-[#E5A93C]" />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            )}

            {lastArrangement && (
              <div className="pt-3 border-t border-white/[0.08] space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#9E9EA8]">
                  <span className="font-semibold text-[#F4F4F6]">{lastArrangement.title}</span>
                  <span className="font-mono tabular-nums">
                    {lastArrangement.bpm} BPM · {lastArrangement.musicalKey}
                  </span>
                </div>
                <p className="text-xs text-[#B5B5C0] leading-relaxed">
                  {lastArrangement.producerNotes}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: 4-Track / 6-Track Channel Faders */}
        <div className="lg:col-span-7 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sliders size={18} className="text-[#E5A93C]" />
              <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">
                {trackMode} Mixing Console
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#8E8E98]">
              {visibleTracks.length} Active Channels
            </span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {visibleTracks.map((track) => {
              const dbLabel =
                track.muted || track.value === 0
                  ? '-∞ dB'
                  : `${((track.value / 100) * 18 - 18).toFixed(1)} dB`;

              return (
                <div key={track.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono tabular-nums text-[#8E8E98]">
                          0{track.id}
                        </span>
                        <span className="text-sm font-semibold text-[#F4F4F6] truncate">
                          {track.name}
                        </span>
                      </div>
                      <div className="text-xs text-[#8E8E98]">{track.role}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-[#D4D4DC] w-16 text-right">
                        {dbLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleMute(track.id)}
                        aria-label={`Mute ${track.name}`}
                        className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                          track.muted
                            ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
                            : 'bg-[#1C1C22] border-white/[0.08] text-[#9E9EA8] hover:text-[#F4F4F6]'
                        }`}
                      >
                        {track.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                        <span>M</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSolo(track.id)}
                        aria-label={`Solo ${track.name}`}
                        className={`min-h-[44px] min-w-[44px] px-3 rounded-lg text-xs font-semibold border flex items-center justify-center transition-colors whitespace-nowrap shrink-0 ${
                          track.solo
                            ? 'bg-[#E5A93C] border-[#E5A93C] text-[#0B0B0E]'
                            : 'bg-[#1C1C22] border-white/[0.08] text-[#9E9EA8] hover:text-[#F4F4F6]'
                        }`}
                      >
                        S
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={track.muted ? 0 : track.value}
                      onChange={(e) => onUpdateTrackValue(track.id, Number(e.target.value))}
                      aria-label={`${track.name} gain fader`}
                      className="studio-fader w-full h-6"
                    />
                    <span className="text-xs font-mono tabular-nums text-[#8E8E98] w-10 text-right">
                      {track.muted ? '0%' : `${track.value}%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
