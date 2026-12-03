import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  Coins,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActorCard, GeneratedVideoClip, ProductionFormat, SavedProject } from '../types';
import {
  detectVisualStyle,
  downloadMediaAsset,
  getVisualStylePromptBoost,
  runFalGeneration,
} from '../utils/falClient';

interface FilmDialogueScreenProps {
  onBack: () => void;
  credits: number;
  onDeductCredits: (amount: number) => void;
  onOpenSettings: () => void;
  falKey: string;
  sceneTitle: string;
  onSceneTitleChange: (val: string) => void;
  sceneDesc: string;
  onSceneDescChange: (val: string) => void;
  format: ProductionFormat;
  onFormatChange: (fmt: ProductionFormat) => void;
  actors: ActorCard[];
  onAddActor: () => void;
  onRemoveActor: (id: string) => void;
  onUpdateActor: (id: string, patch: Partial<ActorCard>) => void;
  onTriggerActorPhotoUpload: (actorId?: string) => void;
  uploadedAudioDurationSec: number;
  onSaveProject: (project: SavedProject) => void;
  onNotify: (title: string, detail: string) => void;
  isRecordingVoice: boolean;
  onToggleVoiceRecord: () => void;
}

const DEFAULT_SCENE_IMAGE = '/src/assets/images/scene_family_confrontation_1796156911701.jpg';
const STAGE_IMAGE = '/src/assets/images/music_video_stage_1796156911605.jpg';

interface PlannedBeat {
  actorLabel: string;
  photoUrl: string | null;
  actionMode: ActorCard['actionMode'];
  dialogue: string;
  durationSec: number;
}

function splitDialogueIntoBeats(text: string): string[] {
  const clean = text.replace(/^["']|["']$/g, '').trim();
  if (!clean) return ['Expressive reaction and performance matching the mood of the scene.'];
  const rawParts = clean
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const part of rawParts) {
    if (part.length <= 160) {
      chunks.push(part);
    } else {
      const words = part.split(/\s+/);
      let buf = '';
      for (const w of words) {
        if ((buf + ' ' + w).trim().length > 150) {
          if (buf) chunks.push(buf.trim());
          buf = w;
        } else {
          buf = (buf + ' ' + w).trim();
        }
      }
      if (buf) chunks.push(buf.trim());
    }
  }
  return chunks.length > 0 ? chunks : [clean];
}

function detectRequestedMinutesSec(text: string): number {
  const minMatch = text.match(/(\d+(?:\.\d+)?)\s*(min|minute|minutes|मिनट)/i);
  if (minMatch) {
    const mins = parseFloat(minMatch[1]);
    if (Number.isFinite(mins) && mins > 0) return Math.round(mins * 60);
  }
  const secMatch = text.match(/(\d+)\s*(sec|second|seconds|सेकंड)/i);
  if (secMatch) {
    const secs = parseInt(secMatch[1], 10);
    if (Number.isFinite(secs) && secs > 0) return secs;
  }
  return 0;
}

export const FilmDialogueScreen: React.FC<FilmDialogueScreenProps> = ({
  onBack,
  credits,
  onDeductCredits,
  onOpenSettings,
  falKey,
  sceneTitle,
  onSceneTitleChange,
  sceneDesc,
  onSceneDescChange,
  format,
  onFormatChange,
  actors,
  onAddActor,
  onRemoveActor,
  onUpdateActor,
  onTriggerActorPhotoUpload,
  uploadedAudioDurationSec,
  onSaveProject,
  onNotify,
  isRecordingVoice,
  onToggleVoiceRecord,
}) => {
  const [isEditingScene, setIsEditingScene] = useState(false);
  const [askAiInput, setAskAiInput] = useState('');
  const [isRewriting, setIsRewriting] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [falQueueStatus, setFalQueueStatus] = useState<string | null>(null);
  const [generatedClips, setGeneratedClips] = useState<GeneratedVideoClip[]>([]);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [speakingActorId, setSpeakingActorId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsFalKey, setNeedsFalKey] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const cancelRequestedRef = useRef(false);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const detectedVisualStyle = useMemo(
    () => detectVisualStyle(`${sceneTitle} ${sceneDesc} ${actors.map((a) => a.dialogue).join(' ')}`),
    [sceneTitle, sceneDesc, actors]
  );

  const plannedBeats = useMemo<PlannedBeat[]>(() => {
    const clipSec = 5;
    const baseBeats: PlannedBeat[] = [];
    actors.forEach((actor) => {
      const chunks = splitDialogueIntoBeats(actor.dialogue);
      chunks.forEach((chunk) => {
        baseBeats.push({
          actorLabel: actor.label,
          photoUrl: actor.photoUrl,
          actionMode: actor.actionMode,
          dialogue: chunk,
          durationSec: clipSec,
        });
      });
    });

    const explicitRequestedSec = detectRequestedMinutesSec(
      `${sceneTitle} ${sceneDesc} ${actors.map((a) => a.dialogue).join(' ')}`
    );
    const targetDurationSec = Math.max(
      baseBeats.length * clipSec,
      Math.round(uploadedAudioDurationSec),
      explicitRequestedSec
    );

    const neededClips = Math.max(baseBeats.length, Math.ceil(targetDurationSec / clipSec));
    const beats: PlannedBeat[] = [...baseBeats];
    let cycleIdx = 0;
    while (beats.length < neededClips && baseBeats.length > 0) {
      const template = baseBeats[cycleIdx % baseBeats.length];
      beats.push({
        ...template,
        dialogue: `${template.dialogue} (Continuation shot ${beats.length + 1})`,
      });
      cycleIdx++;
    }
    return beats;
  }, [actors, sceneTitle, sceneDesc, uploadedAudioDurationSec]);

  const speakPreview = (actor: ActorCard) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingActorId === actor.id) {
      window.speechSynthesis.cancel();
      setSpeakingActorId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = actor.dialogue.replace(/^["']|["']$/g, '').trim();
    if (!clean) return;
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = 0.94;
    utterance.onend = () => setSpeakingActorId(null);
    utterance.onerror = () => setSpeakingActorId(null);
    setSpeakingActorId(actor.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleRewriteWithAi = async (customInstruction?: string) => {
    const instruction = (customInstruction ?? askAiInput).trim();
    if (!instruction && !sceneDesc) return;
    setIsRewriting(true);
    setErrorMsg(null);

    try {
      const primaryDialogue = actors.map((a) => `${a.label}: ${a.dialogue}`).join(' | ');
      const res = await fetch('/api/generate-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: instruction || 'Refine scene description and multi-actor dialogues.',
          sceneTitle,
          sceneDesc,
          dialogueText: primaryDialogue,
          format,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to rewrite script.');
      }

      if (data.sceneTitle) onSceneTitleChange(data.sceneTitle);
      if (data.setting) onSceneDescChange(data.setting);
      if (Array.isArray(data.dialogueLines) && data.dialogueLines.length > 0) {
        actors.forEach((actor, idx) => {
          const lineObj = data.dialogueLines[idx % data.dialogueLines.length];
          if (lineObj?.line) {
            onUpdateActor(actor.id, { dialogue: `"${lineObj.line}"` });
          }
        });
      }
      setAskAiInput('');
      setSuccessMsg('SONOX AI updated your scene & actor dialogues.');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to rewrite dialogue.');
    } finally {
      setIsRewriting(false);
    }
  };

  const handleConfirmAndGenerateVideo = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setErrorMsg('Please connect your fal.ai API key in Settings before generating video.');
      return;
    }

    cancelRequestedRef.current = false;
    setIsGeneratingVideo(true);
    setErrorMsg(null);
    setNeedsFalKey(false);
    setSuccessMsg(null);
    setGeneratedClips([]);
    setActiveClipIdx(0);

    const styleBoost = getVisualStylePromptBoost(detectedVisualStyle);
    const totalScenes = plannedBeats.length;
    const completedClips: GeneratedVideoClip[] = [];

    try {
      for (let i = 0; i < totalScenes; i++) {
        if (cancelRequestedRef.current) break;

        const beat = plannedBeats[i];
        setFalQueueStatus(`Generating Scene ${i + 1} of ${totalScenes} (${beat.actorLabel})...`);

        const actionInstruction =
          beat.actionMode === 'dancing'
            ? 'The character performs expressive dance moves with smooth rhythmic motion and energetic studio framing'
            : beat.actionMode === 'singing'
              ? 'The character sings emotionally with expressive lip-sync, soulful eye contact, and dynamic framing'
              : 'The character delivers dialogue with realistic expressive lip movement, natural gestures, and emotional facial detail';

        const scenePrompt = beat.photoUrl
          ? `${styleBoost}. ${format} Scene ${i + 1}/${totalScenes}: ${sceneTitle}. ${sceneDesc}. ${beat.actorLabel} action: ${actionInstruction}. Spoken dialogue mood: "${beat.dialogue}". Smooth continuity, crisp focus.`
          : `${styleBoost}. ${format} Scene ${i + 1}/${totalScenes}: ${sceneTitle}. ${sceneDesc}. Featured character (${beat.actorLabel}) delivers: "${beat.dialogue}".`;

        let result: Record<string, unknown>;
        if (beat.photoUrl) {
          try {
            result = await runFalGeneration({
              endpoint: 'fal-ai/kling-video/v3/pro/image-to-video',
              falKey,
              input: {
                prompt: scenePrompt,
                start_image_url: beat.photoUrl,
                duration: '5',
              },
              onStatus: (st) =>
                setFalQueueStatus(`Generating Scene ${i + 1} of ${totalScenes}: ${st}`),
            });
          } catch {
            result = await runFalGeneration({
              endpoint: 'fal-ai/minimax/video-01/image-to-video',
              falKey,
              input: {
                prompt: scenePrompt,
                image_url: beat.photoUrl,
              },
              onStatus: (st) =>
                setFalQueueStatus(`Generating Scene ${i + 1} of ${totalScenes}: ${st}`),
            });
          }
        } else {
          try {
            result = await runFalGeneration({
              endpoint: 'fal-ai/minimax/video-01',
              falKey,
              input: {
                prompt: scenePrompt,
                enhance_prompt: true,
              },
              onStatus: (st) =>
                setFalQueueStatus(`Generating Scene ${i + 1} of ${totalScenes}: ${st}`),
            });
          } catch {
            result = await runFalGeneration({
              endpoint: 'fal-ai/ltx-video',
              falKey,
              input: {
                prompt: scenePrompt,
              },
              onStatus: (st) =>
                setFalQueueStatus(`Generating Scene ${i + 1} of ${totalScenes}: ${st}`),
            });
          }
        }

        const videoObj = result.video as { url?: string } | undefined;
        const videoUrl = videoObj?.url;
        if (!videoUrl) {
          throw new Error(`No video URL returned for Scene ${i + 1}.`);
        }

        const clip: GeneratedVideoClip = {
          sceneIndex: i + 1,
          totalScenes,
          actorLabel: beat.actorLabel,
          dialogue: beat.dialogue,
          videoUrl,
          durationSec: beat.durationSec,
        };
        completedClips.push(clip);
        setGeneratedClips([...completedClips]);
      }

      if (completedClips.length > 0) {
        onDeductCredits(completedClips.length * 10);
        setSuccessMsg(
          `Generated ${completedClips.length} seamless scene${completedClips.length > 1 ? 's' : ''} (${detectedVisualStyle}) and saved to My Files!`
        );
        onNotify('Video Sequence Ready', `${sceneTitle} (${completedClips.length} Scenes)`);
        onSaveProject({
          id: `proj-video-${Date.now()}`,
          category: 'film',
          title: sceneTitle || `${format} Scene`,
          subtitle: `${detectedVisualStyle} · ${actors.length} Actor${actors.length > 1 ? 's' : ''} · ${completedClips.length} Scene${completedClips.length > 1 ? 's' : ''}`,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          mediaKind: 'video',
          mediaUrl: completedClips[0].videoUrl,
          videoClips: completedClips.map((c) => c.videoUrl),
          thumbnailUrl: actors.find((a) => a.photoUrl)?.photoUrl || DEFAULT_SCENE_IMAGE,
          scriptText: `${sceneTitle}\n${sceneDesc}\n${actors.map((a) => `${a.label}: ${a.dialogue}`).join('\n')}`,
          format,
        });
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setIsGeneratingVideo(false);
      setFalQueueStatus(null);
    }
  };

  const activeClip = generatedClips[activeClipIdx];
  const fallbackHeroImage =
    actors.find((a) => a.photoUrl)?.photoUrl ||
    (format === 'Music Video' ? STAGE_IMAGE : DEFAULT_SCENE_IMAGE);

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
            Agent - Film &amp; Dialogue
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

      {/* Main Scrollable Card Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Format Switcher Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(['Movie', 'Trailer', 'Music Video', 'Ad Video', 'Social Reel', 'Kids Lesson'] as ProductionFormat[]).map(
            (fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => onFormatChange(fmt)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition ${
                  format === fmt
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] border-transparent text-white'
                    : 'bg-[#171326] border-white/10 text-gray-300 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            )
          )}
        </div>

        {/* Glowing SONOX AI Script & Scene Breakdown Card */}
        <div className="p-[1.5px] rounded-2xl bg-gradient-to-br from-amber-300/45 via-purple-500/50 to-fuchsia-500/50 shadow-[0_0_30px_rgba(168,85,247,0.2)]">
          <div className="rounded-[15px] bg-[#141022] p-4 space-y-3.5">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-[1.5px] rounded-full bg-gradient-to-tr from-[#A855F7] via-[#F59E0B] to-[#EC4899] shrink-0">
                  <div className="w-9 h-9 rounded-full bg-[#151124] flex items-center justify-center">
                    <Bot size={18} className="text-amber-300" />
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-purple-300/80">
                    SONOX AI · {detectedVisualStyle}
                  </div>
                  <h2 className="font-display text-sm font-bold text-white truncate">
                    AI Script &amp; Scene Breakdown
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onTriggerActorPhotoUpload()}
                className="h-8 px-2.5 rounded-full bg-[#211A36] hover:bg-[#2B2246] border border-purple-400/35 text-[11px] font-semibold text-purple-200 inline-flex items-center gap-1.5 shrink-0"
              >
                <ImagePlus size={13} className="text-amber-300" />
                <span>Upload Photos</span>
              </button>
            </div>

            {/* Continuous Video Player when clips generated OR Hero Scene Preview */}
            {generatedClips.length > 0 && activeClip ? (
              <div className="space-y-2">
                <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-purple-400/40 bg-black">
                  <video
                    key={activeClip.videoUrl}
                    controls
                    autoPlay
                    playsInline
                    src={activeClip.videoUrl}
                    onEnded={() => {
                      if (activeClipIdx < generatedClips.length - 1) {
                        setActiveClipIdx((idx) => idx + 1);
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-white">
                    Scene {activeClipIdx + 1} of {generatedClips.length} · {activeClip.actorLabel}
                  </div>
                </div>

                {generatedClips.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {generatedClips.map((clip, idx) => (
                      <button
                        key={`${clip.sceneIndex}-${clip.videoUrl}`}
                        type="button"
                        onClick={() => setActiveClipIdx(idx)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap border transition ${
                          idx === activeClipIdx
                            ? 'bg-purple-600/40 border-fuchsia-400 text-white'
                            : 'bg-[#1A162B] border-white/10 text-gray-300'
                        }`}
                      >
                        Scene {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-white/10 bg-[#0B0912]">
                <img
                  src={fallbackHeroImage}
                  alt={sceneTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/25" />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-white truncate max-w-[75%]">
                    {sceneTitle}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-purple-950/80 border border-purple-400/35 text-[10px] font-semibold text-purple-200">
                    {plannedBeats.length} Scene{plannedBeats.length > 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            )}

            {/* Scene Summary Box */}
            <div className="rounded-xl bg-[#1A162B]/90 border border-white/10 p-3 space-y-2">
              {isEditingScene ? (
                <div className="space-y-2.5">
                  <div>
                    <label className="text-[11px] text-purple-300 block mb-1">Scene Title</label>
                    <input
                      type="text"
                      value={sceneTitle}
                      onChange={(e) => onSceneTitleChange(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#0D0B14] border border-purple-500/35 text-xs text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-purple-300 block mb-1">
                      Scene &amp; Visual Setting (Auto-detects Cinematic / Ultra Realistic / 3D / 2D)
                    </label>
                    <textarea
                      rows={2}
                      value={sceneDesc}
                      onChange={(e) => onSceneDescChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#0D0B14] border border-purple-500/35 text-xs text-white focus:outline-none resize-none"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-gray-200 leading-relaxed">
                  <span className="font-bold text-white">Scene:</span> {sceneDesc}
                </p>
              )}
            </div>

            {/* Dynamic Actor Cards (Actor 1..N each with photo & individual dialogue box) */}
            <div className="space-y-3">
              {actors.map((actor, index) => {
                const isSpeaking = speakingActorId === actor.id;
                const actorImg = actor.photoUrl || (index === 0 ? DEFAULT_SCENE_IMAGE : STAGE_IMAGE);
                return (
                  <div
                    key={actor.id}
                    className="rounded-xl bg-[#19152B] border border-purple-500/30 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onTriggerActorPhotoUpload(actor.id)}
                          className="relative w-12 h-12 rounded-lg overflow-hidden border border-purple-400/40 shrink-0 group"
                          title={`Change ${actor.label} photo`}
                        >
                          <img
                            src={actorImg}
                            alt={actor.label}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                            <ImagePlus size={14} className="text-white" />
                          </div>
                        </button>

                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white">{actor.label}</div>
                          <div className="flex items-center gap-1 mt-1">
                            {(['talking', 'singing', 'dancing'] as const).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => onUpdateActor(actor.id, { actionMode: mode })}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize border transition ${
                                  actor.actionMode === mode
                                    ? 'bg-purple-600/40 border-fuchsia-400 text-white'
                                    : 'bg-[#120E20] border-white/10 text-gray-400'
                                }`}
                              >
                                {mode}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => speakPreview(actor)}
                          aria-label={`Preview ${actor.label} dialogue`}
                          className="w-7 h-7 rounded-lg bg-[#231D3A] border border-white/10 flex items-center justify-center text-purple-200 hover:text-white"
                        >
                          {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onTriggerActorPhotoUpload(actor.id)}
                          aria-label={`Upload photo for ${actor.label}`}
                          className="w-7 h-7 rounded-lg bg-[#231D3A] border border-white/10 flex items-center justify-center text-amber-300 hover:text-amber-200"
                        >
                          <ImagePlus size={13} />
                        </button>
                        {actors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onRemoveActor(actor.id)}
                            aria-label={`Remove ${actor.label}`}
                            className="w-7 h-7 rounded-lg bg-[#231D3A] border border-white/10 flex items-center justify-center text-gray-400 hover:text-rose-300"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={actor.dialogue}
                      onChange={(e) => onUpdateActor(actor.id, { dialogue: e.target.value })}
                      placeholder={`Enter ${actor.label}'s dialogue or action (Hindi / Hinglish / English)...`}
                      className="w-full px-3 py-2 rounded-lg bg-[#110D1D] border border-white/10 focus:border-purple-400 text-xs text-gray-100 placeholder-gray-500 focus:outline-none resize-none leading-relaxed"
                    />
                  </div>
                );
              })}

              <button
                type="button"
                onClick={onAddActor}
                className="w-full h-9 rounded-xl bg-[#1A152D] hover:bg-[#231C3C] border border-dashed border-purple-400/45 text-xs font-semibold text-purple-200 inline-flex items-center justify-center gap-1.5 transition"
              >
                <Plus size={14} className="text-fuchsia-300" />
                <span>+ Add Actor</span>
              </button>
            </div>

            {/* Status Banners */}
            {falQueueStatus && (
              <div className="p-2.5 rounded-xl bg-[#1A152B] border border-purple-500/35 text-xs text-purple-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 size={14} className="animate-spin text-fuchsia-400 shrink-0" />
                  <span className="truncate">{falQueueStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    cancelRequestedRef.current = true;
                  }}
                  className="text-[11px] font-semibold text-rose-300 shrink-0"
                >
                  Stop
                </button>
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
              <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Primary & Secondary Buttons */}
            <div className="space-y-2.5 pt-0.5">
              <button
                type="button"
                onClick={handleConfirmAndGenerateVideo}
                disabled={isGeneratingVideo}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] hover:opacity-95 disabled:opacity-50 text-white text-sm font-bold shadow-[0_0_24px_rgba(168,85,247,0.45)] inline-flex items-center justify-center gap-2 transition"
              >
                {isGeneratingVideo ? <Loader2 size={16} className="animate-spin" /> : <Play size={14} className="fill-white" />}
                <span>
                  {isGeneratingVideo
                    ? `Generating (${generatedClips.length}/${plannedBeats.length})...`
                    : plannedBeats.length > 1
                      ? `Confirm & Generate Video (${plannedBeats.length} Scenes)`
                      : 'Confirm & Generate Video'}
                </span>
              </button>

              {activeClip && (
                <button
                  type="button"
                  onClick={() =>
                    downloadMediaAsset(
                      activeClip.videoUrl,
                      `${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_scene_${activeClip.sceneIndex}.mp4`
                    )
                  }
                  className="w-full h-10 rounded-xl bg-[#211A36] hover:bg-[#2B2246] border border-purple-400/40 text-purple-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <Download size={14} className="text-fuchsia-300" />
                  <span>
                    Download Scene {activeClip.sceneIndex} MP4
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsEditingScene((prev) => !prev)}
                className="w-full h-10 rounded-xl bg-[#1A162B] hover:bg-[#231D38] border border-white/12 text-xs font-semibold text-gray-200 transition"
              >
                {isEditingScene ? 'Done Editing Scene' : 'Edit Script & Scene'}
              </button>

              <p className="text-center text-[11px] text-gray-400">
                Full-length chaining active · Bound only by your fal.ai balance.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Ask AI Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleRewriteWithAi();
        }}
        className="px-4 py-3 bg-[#120F1D] border-t border-white/[0.08] flex items-center gap-2"
      >
        <input
          type="text"
          value={askAiInput}
          onChange={(e) => setAskAiInput(e.target.value)}
          placeholder="Ask AI to change voice, style, or re-write..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#1B162B] border border-purple-500/25 focus:border-purple-400 text-xs sm:text-sm text-white placeholder-gray-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => handleRewriteWithAi('Enhance dramatic tension and rewrite the Hindi/Hinglish actor dialogues.')}
          disabled={isRewriting}
          aria-label="Rewrite script with AI"
          className="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center text-gray-300 shrink-0"
        >
          {isRewriting ? <Loader2 size={16} className="animate-spin text-purple-300" /> : <FileText size={17} />}
        </button>
        <button
          type="button"
          onClick={onToggleVoiceRecord}
          aria-label="Record voice note"
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isRecordingVoice ? 'bg-rose-500 text-white' : 'hover:bg-white/10 text-gray-300'
          }`}
        >
          {isRecordingVoice ? <MicOff size={17} /> : <Mic size={17} />}
        </button>
        <button
          type="submit"
          disabled={isRewriting || !askAiInput.trim()}
          aria-label="Send rewrite request"
          className="w-9 h-9 rounded-full bg-[#2A2242] hover:bg-purple-600 disabled:opacity-45 flex items-center justify-center text-gray-200 hover:text-white shrink-0 transition"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
};
