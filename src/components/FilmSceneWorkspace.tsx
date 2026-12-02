import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  Film,
  Loader2,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ProductionFormat, SavedProject, SceneBreakdown, VideoModelId } from '../types';
import { downloadMediaAsset, runFalGeneration } from '../utils/falClient';

interface FilmSceneWorkspaceProps {
  sceneTitle: string;
  onSceneTitleChange: (val: string) => void;
  sceneDesc: string;
  onSceneDescChange: (val: string) => void;
  dialogueText: string;
  onDialogueTextChange: (val: string) => void;
  format: ProductionFormat;
  onFormatChange: (fmt: ProductionFormat) => void;
  promptHint: string;
  breakdown: SceneBreakdown | null;
  onBreakdownGenerated: (data: SceneBreakdown) => void;
  credits: number;
  onDeductCredits: (amount: number) => void;
  onNotify: (title: string, detail: string) => void;
  falKey: string;
  onOpenSettings: () => void;
  onSaveProject: (project: SavedProject) => void;
}

const FAMILY_SCENE_IMG = '/src/assets/images/scene_family_confrontation_1796156911701.jpg';
const MUSIC_STAGE_IMG = '/src/assets/images/music_video_stage_1796156911605.jpg';

const FORMATS: ProductionFormat[] = ['Movie', 'Trailer', 'Music Video', 'Ad Video', 'AI Story'];

const VIDEO_MODELS: { id: VideoModelId; label: string }[] = [
  { id: 'fal-ai/minimax/video-01', label: 'MiniMax Video-01' },
  { id: 'fal-ai/kling-video/v3/pro/text-to-video', label: 'Kling Video v3 Pro' },
  { id: 'fal-ai/ltx-video', label: 'LTX Video' },
];

export const FilmSceneWorkspace: React.FC<FilmSceneWorkspaceProps> = ({
  sceneTitle,
  onSceneTitleChange,
  sceneDesc,
  onSceneDescChange,
  dialogueText,
  onDialogueTextChange,
  format,
  onFormatChange,
  promptHint,
  breakdown,
  onBreakdownGenerated,
  credits,
  onDeductCredits,
  onNotify,
  falKey,
  onOpenSettings,
  onSaveProject,
}) => {
  const [videoModel, setVideoModel] = useState<VideoModelId>('fal-ai/minimax/video-01');
  const [isGeneratingBreakdown, setIsGeneratingBreakdown] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [falQueueStatus, setFalQueueStatus] = useState<string | null>(null);
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsFalKey, setNeedsFalKey] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const previewImage = format === 'Music Video' ? MUSIC_STAGE_IMG : FAMILY_SCENE_IMG;

  const buildVideoPayload = (prompt: string): Record<string, unknown> => {
    if (videoModel === 'fal-ai/minimax/video-01') {
      return {
        prompt,
        enhance_prompt: true,
      };
    }
    if (videoModel === 'fal-ai/kling-video/v3/pro/text-to-video') {
      return {
        prompt,
        negative_prompt: 'blurry, distorted, low quality, artifacts, flicker',
        duration: '5',
        aspect_ratio: '16:9',
        generate_audio: true,
      };
    }
    return {
      prompt,
      aspect_ratio: '16:9',
      guidance_scale: 5.5,
      num_inference_steps: 28,
    };
  };

  const handleGenerateVideo = async () => {
    if (!falKey.trim()) {
      setNeedsFalKey(true);
      setErrorMsg(`Connect your fal.ai API key in Settings to render ${format} videos.`);
      return;
    }

    setIsGeneratingVideo(true);
    setErrorMsg(null);
    setNeedsFalKey(false);
    setSuccessMsg(null);
    setFalQueueStatus('Composing cinema prompt...');

    try {
      const visualPrompt = [
        `Cinematic 35mm anamorphic ${format.toLowerCase()} production.`,
        sceneTitle ? `Scene: ${sceneTitle}.` : '',
        sceneDesc ? `Environment: ${sceneDesc}.` : '',
        dialogueText ? `Emotional mood from dialogue: ${dialogueText}.` : '',
        promptHint ? `Creative direction: ${promptHint}.` : '',
        'Warm tungsten lighting, natural film grain, steady dolly camera movement, crisp focus, high dynamic range, no artifacts.',
      ]
        .filter(Boolean)
        .join(' ');

      const result = await runFalGeneration({
        endpoint: videoModel,
        falKey,
        input: buildVideoPayload(visualPrompt),
        onStatus: setFalQueueStatus,
      });

      const videoObj = result.video as { url?: string } | undefined;
      const videoUrl = videoObj?.url;
      if (!videoUrl) {
        throw new Error('No video URL returned from fal.ai.');
      }

      setGeneratedVideoUrl(videoUrl);
      onDeductCredits(10);
      setSuccessMsg(`Rendered ${format} scene "${sceneTitle}" and saved to My Projects.`);
      onNotify(`${format} Rendered`, sceneTitle);
      onSaveProject({
        id: `proj-film-${Date.now()}`,
        category: 'film',
        title: sceneTitle || `${format} Scene`,
        subtitle: `${format} · ${sceneDesc}`,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        mediaKind: 'video',
        mediaUrl: videoUrl,
        scriptText: buildScriptText(),
        format,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : `${format} video generation failed.`);
    } finally {
      setIsGeneratingVideo(false);
      setFalQueueStatus(null);
    }
  };

  const handleGenerateScene = async () => {
    if (credits < 10) {
      setErrorMsg('You need at least 10 credits to generate a full scene breakdown.');
      return;
    }
    setIsGeneratingBreakdown(true);
    setErrorMsg(null);
    setNeedsFalKey(false);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/generate-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptHint,
          sceneTitle,
          sceneDesc,
          dialogueText,
          format,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate scene breakdown.');
      }

      onBreakdownGenerated(data);
      onSceneTitleChange(data.sceneTitle || sceneTitle);
      onSceneDescChange(data.setting || sceneDesc);
      if (data.dialogueLines?.[0]?.line) {
        onDialogueTextChange(`"${data.dialogueLines[0].line}"`);
      }
      onDeductCredits(10);
      setSuccessMsg(`Shot breakdown ready for "${data.sceneTitle}".`);
      onNotify('Scene Breakdown Ready', `${data.sceneTitle} (${data.shots?.length ?? 0} shots)`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate scene.');
    } finally {
      setIsGeneratingBreakdown(false);
    }
  };

  const handleAuditionDialogue = () => {
    if (!('speechSynthesis' in window)) {
      setErrorMsg('Browser speech audition is unavailable in this browser.');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const cleanText = dialogueText.replace(/^["']|["']$/g, '').trim();
    if (!cleanText) return;
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 0.94;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const buildScriptText = () => {
    const lines = [
      `TITLE: ${sceneTitle}`,
      `FORMAT: ${format}`,
      `SETTING: ${sceneDesc}`,
      '',
      `ANCHOR DIALOGUE:`,
      dialogueText,
    ];
    if (breakdown) {
      lines.push(
        '',
        `CAMERA DIRECTION: ${breakdown.cameraDirection}`,
        `LIGHTING MOOD: ${breakdown.lightingMood}`,
        `SCORE CUE: ${breakdown.scoreCue}`,
        '',
        'DIALOGUE BREAKDOWN:',
        ...breakdown.dialogueLines.map((d) => `${d.character.toUpperCase()} (${d.emotion}): ${d.line}`),
        '',
        'SHOT LIST:',
        ...breakdown.shots.map(
          (s) => `Shot ${s.shotNumber} [${s.framing} · ${s.movement} · ${s.durationSec}s]: ${s.visualNote}`
        )
      );
    }
    return lines.join('\n');
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(buildScriptText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard access denied.');
    }
  };

  const handleDownloadScript = () => {
    const blob = new Blob([buildScriptText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F4F6]">
            Film &amp; Scene Director
          </h1>
          <p className="text-xs sm:text-sm text-[#9E9EA8]">
            Render Film, Trailer, Ad Video, and Music Video scenes via fal.ai MiniMax or Kling Video, and generate shot breakdowns.
          </p>
        </div>

        {/* Format Selector */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
          {FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => onFormatChange(fmt)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                format === fmt
                  ? 'bg-[#E5A93C] text-[#0B0B0E] font-semibold'
                  : 'text-[#9E9EA8] hover:text-[#F4F4F6]'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Monitor Preview + Director Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Widescreen Monitor */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#9E9EA8]">
            <span className="font-medium text-[#F4F4F6] truncate">{sceneTitle}</span>
            <span className="font-mono tabular-nums shrink-0">
              {generatedVideoUrl ? `MP4 · 16:9 · ${format}` : '2.39:1 · 35mm · 24fps'}
            </span>
          </div>

          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#0D0D10] border border-white/[0.08]">
            {generatedVideoUrl ? (
              <video
                controls
                autoPlay
                loop
                playsInline
                src={generatedVideoUrl}
                className="w-full h-full object-cover bg-black"
              />
            ) : (
              <>
                <img
                  src={previewImage}
                  alt={sceneTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-center space-y-1.5">
                  <p className="text-sm sm:text-base lg:text-lg font-medium text-[#F4F4F6] drop-shadow max-w-2xl mx-auto">
                    {dialogueText || 'Enter your dialogue line to preview cinema subtitle framing.'}
                  </p>
                  <p className="text-[11px] text-[#C8C8D2]">
                    {sceneDesc}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAuditionDialogue}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-semibold text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
              >
                {isSpeaking ? <VolumeX size={15} className="text-[#E5A93C]" /> : <Volume2 size={15} className="text-[#E5A93C]" />}
                <span>{isSpeaking ? 'Stop Audition' : 'Audition Line'}</span>
              </button>
              {generatedVideoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    downloadMediaAsset(
                      generatedVideoUrl,
                      `${sceneTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.mp4`
                    )
                  }
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Download size={15} />
                  <span>Download MP4</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#D4D4DC] transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copied ? 'Copied' : 'Copy Script'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadScript}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#D4D4DC] transition-colors whitespace-nowrap shrink-0"
              >
                <Download size={14} />
                <span>Export .TXT</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Scene Script Editor & Video Engine */}
        <div className="lg:col-span-5 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[#F4F4F6]">
                Scene Parameters
              </h2>
              <span className={`text-xs font-medium ${falKey ? 'text-emerald-400' : 'text-[#8E8E98]'}`}>
                {falKey ? 'AI Studio Connected' : 'Key Required'}
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#9E9EA8] block">fal.ai Video Engine</span>
              <div className="flex flex-wrap gap-1.5">
                {VIDEO_MODELS.map((model) => (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => setVideoModel(model.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      videoModel === model.id
                        ? 'bg-[#E5A93C]/15 border-[#E5A93C] text-[#F4F4F6]'
                        : 'bg-[#0D0D10] border-white/[0.08] text-[#9E9EA8] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {model.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="scene-title-input" className="text-xs text-[#9E9EA8] block">
                Scene Heading
              </label>
              <input
                id="scene-title-input"
                type="text"
                value={sceneTitle}
                onChange={(e) => onSceneTitleChange(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0D0D10] border border-white/[0.1] text-sm text-[#F4F4F6] focus:outline-none focus:border-[#E5A93C]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="scene-setting-input" className="text-xs text-[#9E9EA8] block">
                Setting &amp; Atmosphere
              </label>
              <textarea
                id="scene-setting-input"
                rows={2}
                value={sceneDesc}
                onChange={(e) => onSceneDescChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D10] border border-white/[0.1] text-sm text-[#F4F4F6] focus:outline-none focus:border-[#E5A93C] resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="scene-dialogue-input" className="text-xs text-[#9E9EA8] block">
                Lead Dialogue (Hindi, Hinglish, or English)
              </label>
              <textarea
                id="scene-dialogue-input"
                rows={3}
                value={dialogueText}
                onChange={(e) => onDialogueTextChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0D0D10] border border-white/[0.1] text-sm text-[#F4F4F6] focus:outline-none focus:border-[#E5A93C] resize-none leading-relaxed"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {falQueueStatus && (
              <div className="p-3 rounded-lg bg-[#0D0D10] border border-white/[0.08] text-xs text-[#D4D4DC] flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-[#E5A93C] shrink-0" />
                <span>{falQueueStatus}</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 space-y-2">
                <div>{errorMsg}</div>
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

            {successMsg && (
              <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 flex items-start gap-2">
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGenerateVideo}
              disabled={isGeneratingVideo || isGeneratingBreakdown}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] disabled:opacity-50 text-[#0B0B0E] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {isGeneratingVideo ? <Loader2 size={16} className="animate-spin" /> : <Film size={16} />}
              <span>{isGeneratingVideo ? `Rendering ${format}...` : `Generate ${format} Video`}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateScene}
              disabled={isGeneratingBreakdown || isGeneratingVideo}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1C22] hover:bg-[#25252D] disabled:opacity-50 border border-white/[0.1] text-[#F4F4F6] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {isGeneratingBreakdown ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} className="text-[#E5A93C]" />}
              <span>{isGeneratingBreakdown ? 'Generating Shot List...' : 'Generate AI Shot Breakdown'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Generated Breakdown Section */}
      {breakdown && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Clapperboard size={17} className="text-[#E5A93C]" />
              <h3 className="font-display text-base font-semibold text-[#F4F4F6]">
                Extended Dialogue
              </h3>
            </div>
            <div className="space-y-4 divide-y divide-white/[0.06]">
              {breakdown.dialogueLines.map((item, idx) => (
                <div key={idx} className="pt-3 first:pt-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-[#E5A93C] uppercase tracking-wider">
                      {item.character}
                    </span>
                    <span aria-hidden="true" className="text-[#6B6B76]">·</span>
                    <span className="text-[#8E8E98]">{item.emotion}</span>
                  </div>
                  <p className="text-sm text-[#E4E4EA] leading-relaxed">{item.line}</p>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-white/[0.08] space-y-1.5 text-xs text-[#9E9EA8]">
              <div>
                <span className="text-[#F4F4F6] font-medium">Lighting:</span> {breakdown.lightingMood}
              </div>
              <div>
                <span className="text-[#F4F4F6] font-medium">Score Cue:</span> {breakdown.scoreCue}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera size={17} className="text-[#E5A93C]" />
                <h3 className="font-display text-base font-semibold text-[#F4F4F6]">
                  Director Shot List
                </h3>
              </div>
              <span className="text-xs text-[#8E8E98] truncate max-w-xs">{breakdown.cameraDirection}</span>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {breakdown.shots.map((shot) => (
                <div key={shot.shotNumber} className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-[#E5A93C]">
                        Shot {String(shot.shotNumber).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true" className="text-[#6B6B76]">·</span>
                      <span className="font-medium text-[#F4F4F6]">{shot.framing}</span>
                      <span aria-hidden="true" className="text-[#6B6B76]">·</span>
                      <span className="text-[#9E9EA8]">{shot.movement}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#B5B5C0] leading-relaxed">
                      {shot.visualNote}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#8E8E98] shrink-0">
                    {shot.durationSec}s
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
