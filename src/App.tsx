import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  FolderOpen,
  Home,
  Plus,
  Search,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { StudioAudioEngine } from './audio/AudioEngine';
import { AgentScreen } from './components/AgentScreen';
import { ExploreScreen } from './components/ExploreScreen';
import { FilmDialogueScreen } from './components/FilmDialogueScreen';
import { HomeScreen } from './components/HomeScreen';
import { MyFilesScreen } from './components/MyFilesScreen';
import { SettingsModal } from './components/SettingsModal';
import { StudioMixerScreen } from './components/StudioMixerScreen';
import {
  ActorCard,
  AgentDirectorPlan,
  AgentMessage,
  AgentModelChoice,
  MixerTrack,
  MobileScreen,
  ProductionFormat,
  RemixStyle,
  SavedProject,
  StudioNotification,
  TrackMode,
} from './types';
import { getSavedFalKey, saveFalKey } from './utils/falClient';

const PROJECTS_STORAGE_KEY = 'sonox_saved_projects_v2';

const DEFAULT_WAVEFORM = [
  0.22, 0.48, 0.34, 0.72, 0.56, 0.28, 0.84, 0.62, 0.42, 0.9, 0.68,
  0.35, 0.76, 0.52, 0.31, 0.88, 0.64, 0.46, 0.78, 0.94, 0.55, 0.38,
  0.71, 0.85, 0.49, 0.3, 0.79, 0.61, 0.44, 0.92, 0.67, 0.36, 0.74,
  0.54, 0.29, 0.83, 0.58, 0.41, 0.75, 0.48, 0.33, 0.62, 0.39, 0.24,
];

const INITIAL_TRACKS: MixerTrack[] = [
  { id: 1, name: 'Clean Vocals', role: 'Lead & Rap', value: 85, color: 'purple', muted: false, solo: false },
  { id: 2, name: 'DJ/Bollywood Beat', role: 'Club Kick & Drop', value: 75, color: 'amber', muted: false, solo: false },
  { id: 3, name: 'Bass & Tabla', role: 'Low End & Groove', value: 60, color: 'cyan', muted: false, solo: false },
  { id: 4, name: 'Melody & Synth', role: 'Pads & Leads', value: 40, color: 'pink', muted: false, solo: false },
  { id: 5, name: 'Backing Harmony & Echo', role: 'Vocal Layers', value: 52, color: 'emerald', muted: false, solo: false },
  { id: 6, name: 'DJ & Ambient FX', role: 'Limiter & Space', value: 68, color: 'indigo', muted: false, solo: false },
];

const INITIAL_ACTORS: ActorCard[] = [
  {
    id: 'actor-1',
    label: 'Actor 1',
    photoUrl: null,
    dialogue: '"Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga."',
    actionMode: 'talking',
  },
];

const VALID_REMIX_STYLES: RemixStyle[] = [
  'Bollywood DJ Remix',
  'Original Studio Master',
  'Acoustic Film',
  'Desi Hip-Hop/Rap',
  'Trap',
];

const VALID_FORMATS: ProductionFormat[] = [
  'Movie',
  'Trailer',
  'Music Video',
  'Ad Video',
  'Social Reel',
  'Kids Lesson',
  'AI Story',
];

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '02:45';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function resizeImageToDataUri(file: File, maxDim = 1024): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState<MobileScreen>('home');
  const [screenHistory, setScreenHistory] = useState<MobileScreen[]>([]);
  const [credits, setCredits] = useState<number>(180);

  // fal.ai Key State
  const [falKey, setFalKey] = useState<string>(() => getSavedFalKey());
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Home & Modals
  const [homePrompt, setHomePrompt] = useState<string>('');
  const [isHomeListening, setIsHomeListening] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isProOpen, setIsProOpen] = useState<boolean>(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<StudioNotification[]>([
    {
      id: 'notif-1',
      title: 'Welcome to SONOX Studio',
      detail: 'Upload vocal audio or photos, or speak to SONOX AI Director in Hindi, Hinglish, or English.',
      time: 'Now',
      unread: true,
    },
  ]);

  // Studio Mixer State
  const audioEngine = useMemo(() => new StudioAudioEngine(), []);
  const [uploadedFileName, setUploadedFileName] = useState<string>('My_Vocal_Melody.wav');
  const [hasUploadedAudio, setHasUploadedAudio] = useState<boolean>(false);
  const [uploadedAudioDurationSec, setUploadedAudioDurationSec] = useState<number>(0);
  const [uploadedDurationLabel, setUploadedDurationLabel] = useState<string>('02:45');
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(DEFAULT_WAVEFORM);
  const [trackMode, setTrackMode] = useState<TrackMode>('4-Track');
  const [tracks, setTracks] = useState<MixerTrack[]>(INITIAL_TRACKS);
  const [remixStyle, setRemixStyle] = useState<RemixStyle>('Bollywood DJ Remix');
  const [bpm, setBpm] = useState<number>(104);
  const [studioInstructions, setStudioInstructions] = useState<string>('');

  // Multi-Actor Film & Dialogue State
  const [filmFormat, setFilmFormat] = useState<ProductionFormat>('Movie');
  const [sceneTitle, setSceneTitle] = useState<string>('Scene 1: Family Confrontation');
  const [sceneDesc, setSceneDesc] = useState<string>('Warmly lit family living room in the evening.');
  const [actors, setActors] = useState<ActorCard[]>(INITIAL_ACTORS);

  // Agent State
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([]);
  const [agentModel, setAgentModel] = useState<AgentModelChoice>('kling-v3');
  const [pendingAgentPrompt, setPendingAgentPrompt] = useState<string | null>(null);

  // Saved Projects Library
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => {
    try {
      const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  // Mic Recording State
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const recTargetRef = useRef<'studio' | 'film'>('studio');
  const homeRecognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // File Input Refs
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const targetActorIdForPhotoRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(savedProjects.slice(0, 30)));
    } catch {
      // Ignore quota exceeded
    }
  }, [savedProjects]);

  useEffect(() => {
    return () => {
      audioEngine.stop();
      homeRecognitionRef.current?.stop();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [audioEngine]);

  const stopHomePreview = () => {
    if (playingPreviewId === 'neon') {
      audioEngine.stop();
    } else if (playingPreviewId === 'echoes') {
      audioEngine.stop();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    setPlayingPreviewId(null);
  };

  const navigateTo = (next: MobileScreen) => {
    if (next !== activeScreen) {
      stopHomePreview();
      setScreenHistory((prev) => [...prev.slice(-10), activeScreen]);
      setActiveScreen(next);
    }
  };

  const handleBack = () => {
    stopHomePreview();
    setScreenHistory((prev) => {
      if (prev.length === 0) {
        setActiveScreen('home');
        return [];
      }
      const target = prev[prev.length - 1];
      setActiveScreen(target);
      return prev.slice(0, -1);
    });
  };

  const pushNotification = (title: string, detail: string) => {
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        title,
        detail,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        unread: true,
      },
      ...prev.slice(0, 14),
    ]);
  };

  const handleSaveFalKey = (nextKey: string) => {
    saveFalKey(nextKey);
    setFalKey(nextKey);
    if (nextKey) {
      pushNotification('fal.ai Connected', 'Studio song and video generation is ready.');
    }
  };

  const handleDeductCredits = (amount: number) => {
    setCredits((prev) => Math.max(0, prev - amount));
  };

  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => [project, ...prev]);
  };

  const handleDeleteProject = (id: string) => {
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleOpenTool = (opts: {
    screen: MobileScreen;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: TrackMode;
    sceneTitle?: string;
    sceneDesc?: string;
    dialogue?: string;
  }) => {
    if (opts.format) setFilmFormat(opts.format);
    if (opts.remixStyle) {
      setRemixStyle(opts.remixStyle);
      audioEngine.setStyle(opts.remixStyle);
    }
    if (opts.trackMode) setTrackMode(opts.trackMode);
    if (opts.sceneTitle) setSceneTitle(opts.sceneTitle);
    if (opts.sceneDesc) setSceneDesc(opts.sceneDesc);
    if (opts.dialogue) {
      setActors((prev) =>
        prev.map((a, idx) => (idx === 0 ? { ...a, dialogue: opts.dialogue! } : a))
      );
    }
    navigateTo(opts.screen);
  };

  const handleAudioFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    const file = files?.[0];
    e.target.value = '';
    if (!file) return;

    setBannerError(null);
    try {
      const decoded = await audioEngine.loadAudioBlob(file);
      setUploadedFileName(file.name);
      setHasUploadedAudio(true);
      setUploadedAudioDurationSec(decoded.duration);
      setUploadedDurationLabel(formatDuration(decoded.duration));
      setWaveformPeaks(decoded.peaks);
      pushNotification('Vocal Uploaded', `${file.name} loaded with noise-clean & melody lock.`);
      if (activeScreen !== 'home' && activeScreen !== 'agent') {
        navigateTo('studio');
      }
    } catch {
      setBannerError('Could not decode that audio file. Please try WAV, MP3, or M4A.');
    }
  };

  const triggerPhotoPicker = (actorId?: string) => {
    targetActorIdForPhotoRef.current = actorId ?? null;
    photoInputRef.current?.click();
  };

  const handlePhotoFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length === 0) return;

    setBannerError(null);
    try {
      const resizedUrls = await Promise.all(fileList.map((f) => resizeImageToDataUri(f, 1024)));
      const targetActorId = targetActorIdForPhotoRef.current;
      targetActorIdForPhotoRef.current = null;

      if (targetActorId && resizedUrls.length === 1) {
        setActors((prev) =>
          prev.map((actor) =>
            actor.id === targetActorId ? { ...actor, photoUrl: resizedUrls[0] } : actor
          )
        );
      } else {
        // Dynamically build 1 card for 1 photo, or N cards (e.g. Actor 1..Actor 4) for N photos
        const newCast: ActorCard[] = resizedUrls.map((url, idx) => ({
          id: `actor-${Date.now()}-${idx + 1}`,
          label: `Actor ${idx + 1}`,
          photoUrl: url,
          dialogue:
            actors[idx]?.dialogue ??
            (idx === 0
              ? '"Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga."'
              : ''),
          actionMode: actors[idx]?.actionMode ?? 'talking',
        }));
        setActors(newCast);
      }

      pushNotification(
        'Actor Photos Attached',
        `${resizedUrls.length} Actor card${resizedUrls.length > 1 ? 's' : ''} ready with individual dialogue boxes.`
      );
    } catch {
      setBannerError('Could not process selected photo(s).');
    }
  };

  const handleAddActor = () => {
    setActors((prev) => [
      ...prev,
      {
        id: `actor-${Date.now()}`,
        label: `Actor ${prev.length + 1}`,
        photoUrl: null,
        dialogue: '',
        actionMode: 'talking',
      },
    ]);
  };

  const handleRemoveActor = (id: string) => {
    setActors((prev) => {
      const filtered = prev.filter((a) => a.id !== id);
      return filtered.map((a, idx) => ({ ...a, label: `Actor ${idx + 1}` }));
    });
  };

  const handleUpdateActor = (id: string, patch: Partial<ActorCard>) => {
    setActors((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const toggleRecording = async (target: 'studio' | 'film') => {
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setBannerError('Microphone recording is not supported in this browser.');
      return;
    }

    setBannerError(null);
    recTargetRef.current = target;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(mediaChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        try {
          const decoded = await audioEngine.loadAudioBlob(blob);
          const recName = `Voice_Recording_${new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }).replace(/[:\s]/g, '')}.webm`;
          setUploadedFileName(recName);
          setHasUploadedAudio(true);
          setUploadedAudioDurationSec(decoded.duration);
          setUploadedDurationLabel(formatDuration(decoded.duration));
          setWaveformPeaks(decoded.peaks);
          pushNotification('Voice Recorded', `${recName} loaded into Studio Mixer.`);
          if (recTargetRef.current === 'studio') {
            navigateTo('studio');
          }
        } catch {
          setBannerError('Recorded audio could not be processed. Please try again.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setBannerError('Microphone access was denied. Enable mic permission or upload an audio file.');
    }
  };

  const handleHomeMicToggle = () => {
    if (isHomeListening && homeRecognitionRef.current) {
      homeRecognitionRef.current.stop();
      setIsHomeListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      void toggleRecording('studio');
      return;
    }

    setBannerError(null);
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.continuous = false;

    const base = homePrompt.trim();
    recognition.onresult = (ev) => {
      let spoken = '';
      for (let i = 0; i < ev.results.length; i++) {
        spoken += ev.results[i][0].transcript;
      }
      setHomePrompt(base ? `${base} ${spoken.trim()}` : spoken.trim());
    };
    recognition.onerror = () => {
      setIsHomeListening(false);
    };
    recognition.onend = () => {
      setIsHomeListening(false);
    };

    homeRecognitionRef.current = recognition;
    setIsHomeListening(true);
    recognition.start();
  };

  const handleToggleHomePreview = (id: 'neon' | 'echoes') => {
    if (playingPreviewId === id) {
      stopHomePreview();
      return;
    }
    stopHomePreview();

    if (id === 'neon') {
      audioEngine.updateTracks(tracks);
      audioEngine.setStyle('Bollywood DJ Remix');
      audioEngine.start();
      setPlayingPreviewId('neon');
    } else {
      audioEngine.updateTracks(tracks);
      audioEngine.setStyle('Acoustic Film');
      audioEngine.start();
      if ('speechSynthesis' in window) {
        const cue = new SpeechSynthesisUtterance(
          'In the stillness of midnight, only one melody echoes across the city.'
        );
        cue.rate = 0.92;
        cue.onend = () => {
          audioEngine.stop();
          setPlayingPreviewId(null);
        };
        window.speechSynthesis.speak(cue);
      }
      setPlayingPreviewId('echoes');
    }
  };

  const handleHomePromptSubmit = () => {
    const trimmed = homePrompt.trim();
    if (!trimmed) {
      navigateTo('agent');
      return;
    }
    setHomePrompt('');
    setPendingAgentPrompt(trimmed);
    navigateTo('agent');
  };

  const handleApplyPlanToStudio = (plan: AgentDirectorPlan | undefined, requestedMode: TrackMode) => {
    setTrackMode(requestedMode);
    if (plan) {
      const style = VALID_REMIX_STYLES.includes(plan.remixStyle)
        ? plan.remixStyle
        : 'Bollywood DJ Remix';
      setRemixStyle(style);
      audioEngine.setStyle(style);
      if (typeof plan.bpm === 'number' && plan.bpm >= 60 && plan.bpm <= 165) {
        setBpm(plan.bpm);
        audioEngine.setBpm(plan.bpm);
      }
      if (plan.studioInstructions) {
        setStudioInstructions(plan.studioInstructions);
      }
    }
    navigateTo('studio');
  };

  const handleApplyPlanToVideo = (plan: AgentDirectorPlan | undefined, rawReplyText: string) => {
    if (plan) {
      if (plan.sceneTitle) setSceneTitle(plan.sceneTitle);
      if (plan.sceneDesc) {
        const hasStyleTag =
          /cinematic|realistic|3d|cartoon/i.test(plan.sceneDesc);
        setSceneDesc(
          hasStyleTag || !plan.visualStyle
            ? plan.sceneDesc
            : `${plan.visualStyle} style: ${plan.sceneDesc}`
        );
      }
      if (VALID_FORMATS.includes(plan.videoFormat)) {
        setFilmFormat(plan.videoFormat);
      }
      setActors((prev) =>
        prev.map((actor, idx) => ({
          ...actor,
          dialogue:
            plan.actorDialogues?.[idx] ||
            (idx === 0 ? plan.dialogue || actor.dialogue : actor.dialogue),
        }))
      );
    } else if (rawReplyText) {
      setSceneDesc(rawReplyText);
    }
    navigateTo('film');
  };

  const handleUpdateTrackValue = (id: number, val: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, value: val, muted: val > 0 ? false : t.muted } : t))
    );
  };

  const handleToggleMute = (id: number) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t)));
  };

  const handleToggleSolo = (id: number) => {
    setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, solo: !t.solo } : t)));
  };

  const handleOpenSavedProject = (project: SavedProject) => {
    if (project.category === 'film') {
      if (project.format) setFilmFormat(project.format);
      setSceneTitle(project.title);
      if (project.scriptText) {
        const lines = project.scriptText.split('\n');
        if (lines[1]) setSceneDesc(lines[1]);
        if (lines[2]) {
          setActors((prev) =>
            prev.map((a, idx) => (idx === 0 ? { ...a, dialogue: lines[2] } : a))
          );
        }
      }
      navigateTo('film');
    } else {
      if (project.style && VALID_REMIX_STYLES.includes(project.style as RemixStyle)) {
        setRemixStyle(project.style as RemixStyle);
        audioEngine.setStyle(project.style as RemixStyle);
      }
      navigateTo('studio');
    }
  };

  const unreadCount = notifications.filter((n) => n.unread).length;
  const uploadedPhotoCount = actors.filter((a) => Boolean(a.photoUrl)).length;
  const showBottomNav = activeScreen === 'home' || activeScreen === 'explore' || activeScreen === 'files';

  const quickSearchItems = [
    { label: 'Create Song · Studio Song & DJ Remix', action: () => handleOpenTool({ screen: 'studio', remixStyle: 'Bollywood DJ Remix' }) },
    { label: '4-Track Studio Live Mixer', action: () => handleOpenTool({ screen: 'studio', trackMode: '4-Track' }) },
    { label: '6-Track Vocal Mix & Auto-Tune', action: () => handleOpenTool({ screen: 'studio', trackMode: '6-Track' }) },
    { label: 'Multi-Actor Video Studio', action: () => handleOpenTool({ screen: 'film', format: 'Movie' }) },
    { label: 'Music Video Director', action: () => handleOpenTool({ screen: 'film', format: 'Music Video' }) },
    { label: 'Upload Actor Photos (1 or Multiple)', action: () => { setIsSearchOpen(false); triggerPhotoPicker(); } },
    ...savedProjects.map((p) => ({
      label: `File: ${p.title}`,
      action: () => handleOpenSavedProject(p),
    })),
  ].filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()));

  return (
    <div className="min-h-screen w-full bg-[#0D0B14] text-[#F4F2FA] flex flex-col relative overflow-x-hidden">
      {/* Ambient top neon glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(168,85,247,0.22),transparent_70%)] z-0"
        aria-hidden="true"
      />

      {/* Hidden native pickers for Audio & Multi-Photo uploads */}
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        onChange={handleAudioFileSelected}
        className="hidden"
      />
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handlePhotoFilesSelected}
        className="hidden"
      />

      {/* Inline error toast (never window.alert) */}
      {bannerError && (
        <div className="fixed top-3 left-3 right-3 z-50 px-3.5 py-2.5 rounded-xl bg-rose-950/95 border border-rose-500/50 text-xs text-rose-100 flex items-center justify-between gap-2 shadow-xl">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            aria-label="Dismiss error"
            className="p-1 text-rose-200 hover:text-white shrink-0"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Active Screen */}
      <main className="relative z-10 flex-1 flex flex-col w-full">
        {activeScreen === 'home' && (
          <HomeScreen
            promptText={homePrompt}
            onPromptChange={setHomePrompt}
            onSubmitPrompt={handleHomePromptSubmit}
            onTriggerAudioUpload={() => audioInputRef.current?.click()}
            onTriggerPhotoUpload={() => triggerPhotoPicker()}
            hasUploadedAudio={hasUploadedAudio}
            uploadedAudioName={uploadedFileName}
            uploadedPhotoCount={uploadedPhotoCount}
            isRecording={isHomeListening || isRecording}
            onToggleRecord={handleHomeMicToggle}
            unreadNotifications={unreadCount}
            onOpenSearch={() => setIsSearchOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenProModal={() => setIsProOpen(true)}
            falConnected={falKey.trim().length > 0}
            onOpenTool={handleOpenTool}
            playingPreviewId={playingPreviewId}
            onTogglePreview={handleToggleHomePreview}
          />
        )}

        {activeScreen === 'explore' && (
          <ExploreScreen
            onSelectPreset={(opts) => handleOpenTool(opts)}
          />
        )}

        {activeScreen === 'files' && (
          <MyFilesScreen
            projects={savedProjects}
            onDeleteProject={handleDeleteProject}
            onOpenProject={handleOpenSavedProject}
            onGoCreate={(target) => navigateTo(target)}
          />
        )}

        {activeScreen === 'agent' && (
          <AgentScreen
            messages={agentMessages}
            onAddMessages={(userMsg, assistantMsg) =>
              setAgentMessages((prev) => [...prev, userMsg, assistantMsg])
            }
            onResetChat={() => setAgentMessages([])}
            onClose={handleBack}
            onOpenTool={handleOpenTool}
            onApplyPlanToStudio={handleApplyPlanToStudio}
            onApplyPlanToVideo={handleApplyPlanToVideo}
            onTriggerPhotoUpload={() => triggerPhotoPicker()}
            onTriggerAudioUpload={() => audioInputRef.current?.click()}
            actors={actors}
            hasUploadedAudio={hasUploadedAudio}
            uploadedAudioName={uploadedFileName}
            selectedModel={agentModel}
            onSelectModel={setAgentModel}
            studioContext={`Remix Style: ${remixStyle}, Vocal File: ${uploadedFileName}, Film Scene: ${sceneTitle}`}
            initialPromptToSend={pendingAgentPrompt}
            onClearInitialPrompt={() => setPendingAgentPrompt(null)}
          />
        )}

        {activeScreen === 'film' && (
          <FilmDialogueScreen
            onBack={handleBack}
            credits={credits}
            onDeductCredits={handleDeductCredits}
            onOpenSettings={() => setIsSettingsOpen(true)}
            falKey={falKey}
            sceneTitle={sceneTitle}
            onSceneTitleChange={setSceneTitle}
            sceneDesc={sceneDesc}
            onSceneDescChange={setSceneDesc}
            format={filmFormat}
            onFormatChange={setFilmFormat}
            actors={actors}
            onAddActor={handleAddActor}
            onRemoveActor={handleRemoveActor}
            onUpdateActor={handleUpdateActor}
            onTriggerActorPhotoUpload={(actorId) => triggerPhotoPicker(actorId)}
            uploadedAudioDurationSec={uploadedAudioDurationSec}
            onSaveProject={handleSaveProject}
            onNotify={pushNotification}
            isRecordingVoice={isRecording}
            onToggleVoiceRecord={() => void toggleRecording('film')}
          />
        )}

        {activeScreen === 'studio' && (
          <StudioMixerScreen
            onBack={handleBack}
            credits={credits}
            onDeductCredits={handleDeductCredits}
            onOpenSettings={() => setIsSettingsOpen(true)}
            falKey={falKey}
            audioEngine={audioEngine}
            uploadedFileName={uploadedFileName}
            uploadedDurationLabel={uploadedDurationLabel}
            waveformPeaks={waveformPeaks}
            onTriggerAudioUpload={() => audioInputRef.current?.click()}
            isRecording={isRecording}
            onToggleRecord={() => void toggleRecording('studio')}
            tracks={tracks}
            trackMode={trackMode}
            onTrackModeChange={setTrackMode}
            onUpdateTrackValue={handleUpdateTrackValue}
            onToggleMute={handleToggleMute}
            onToggleSolo={handleToggleSolo}
            remixStyle={remixStyle}
            onRemixStyleChange={setRemixStyle}
            bpm={bpm}
            instructions={studioInstructions}
            onInstructionsChange={setStudioInstructions}
            onSaveProject={handleSaveProject}
            onNotify={pushNotification}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (Home, Explore, +, Studio, My Files) */}
      {showBottomNav && (
        <nav
          aria-label="Primary bottom navigation"
          className="fixed bottom-0 inset-x-0 z-40 h-20 bg-[#110E1C]/95 backdrop-blur-xl border-t border-white/[0.08] px-3 flex items-center justify-around"
        >
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className={`flex flex-col items-center justify-center gap-1 w-14 py-1 transition ${
              activeScreen === 'home' ? 'text-purple-400' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Home size={20} className={activeScreen === 'home' ? 'fill-purple-500/25' : ''} />
            <span className="text-[11px] font-semibold">Home</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('explore')}
            className={`flex flex-col items-center justify-center gap-1 w-14 py-1 transition ${
              activeScreen === 'explore' ? 'text-purple-400' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Compass size={20} />
            <span className="text-[11px] font-semibold">Explore</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('agent')}
            aria-label="Open SONOX AI Agent"
            className="-mt-6 w-14 h-14 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shadow-[0_0_26px_rgba(168,85,247,0.65)] ring-4 ring-[#0D0B14] active:scale-95 transition"
          >
            <Plus size={26} strokeWidth={2.5} />
          </button>

          <button
            type="button"
            onClick={() => navigateTo('studio')}
            className="flex flex-col items-center justify-center gap-1 w-14 py-1 text-gray-400 hover:text-gray-200 transition"
          >
            <Sliders size={20} />
            <span className="text-[11px] font-semibold">Studio</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('files')}
            className={`flex flex-col items-center justify-center gap-1 w-14 py-1 transition ${
              activeScreen === 'files' ? 'text-purple-400' : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <FolderOpen size={20} />
            <span className="text-[11px] font-semibold">My Files</span>
          </button>
        </nav>
      )}

      {/* Search Modal */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-start justify-center pt-16 px-4"
          onClick={() => setIsSearchOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#151124] border border-purple-500/40 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <Search size={16} className="text-purple-300 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search studio tools, remix styles, or files..."
                className="flex-1 bg-transparent text-sm text-white placeholder-gray-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-gray-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
              {quickSearchItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    item.action();
                  }}
                  className="w-full py-2.5 px-1 text-left text-xs font-medium text-gray-200 hover:text-purple-300 flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  <Sparkles size={13} className="text-purple-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Sheet */}
      {isNotificationsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-start justify-center pt-16 px-4"
          onClick={() => setIsNotificationsOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#151124] border border-purple-500/40 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-white">Notifications</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
                    }
                    className="text-[11px] font-semibold text-purple-300"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsNotificationsOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 text-gray-400 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-3 rounded-xl bg-[#1B162D] border border-white/[0.06] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{n.title}</span>
                    <span className="text-[10px] font-mono text-gray-400">{n.time}</span>
                  </div>
                  <p className="text-xs text-gray-300">{n.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRO / Credits Modal */}
      {isProOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center px-4"
          onClick={() => setIsProOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#151124] border border-fuchsia-500/45 p-5 space-y-4 shadow-[0_0_40px_rgba(217,70,239,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown size={20} className="text-amber-300 fill-amber-300" />
                <h2 className="font-display text-lg font-bold text-white">SONOX PRO</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsProOpen(false)}
                aria-label="Close PRO dialog"
                className="p-1 text-gray-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#1D1731] border border-purple-500/35 flex items-center justify-between">
              <span className="text-xs text-gray-300">Available Studio Credits</span>
              <span className="text-sm font-bold text-amber-300 inline-flex items-center gap-1.5">
                <Coins size={14} />
                {credits} Credits
              </span>
            </div>

            <div className="space-y-2 text-xs text-gray-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                <span>Unlimited-length Studio Songs &amp; Multi-Actor Video Chaining</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                <span>Zero-distortion 4-Track &amp; 6-Track full 16-bit WAV export</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCredits((c) => c + 100);
                  setIsProOpen(false);
                }}
                className="flex-1 h-10 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-xs font-bold"
              >
                +100 Credits
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsProOpen(false);
                  setIsSettingsOpen(true);
                }}
                className="h-10 px-3.5 rounded-xl bg-[#1E1930] border border-white/10 text-xs font-semibold text-gray-200"
              >
                API Key
              </button>
            </div>
          </div>
        </div>
      )}

      {/* fal.ai API Key Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        savedKey={falKey}
        onClose={() => setIsSettingsOpen(false)}
        onSaveKey={handleSaveFalKey}
      />
    </div>
  );
}
