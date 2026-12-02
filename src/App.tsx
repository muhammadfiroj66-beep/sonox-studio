import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  CheckCircle2,
  Film,
  FolderOpen,
  Home,
  Search,
  Settings,
  Sliders,
  Upload,
  X,
} from 'lucide-react';
import { StudioAudioEngine } from './audio/AudioEngine';
import { AgentWorkspace } from './components/AgentWorkspace';
import { AudioStudioWorkspace } from './components/AudioStudioWorkspace';
import { FilmSceneWorkspace } from './components/FilmSceneWorkspace';
import { HomeWorkspace } from './components/HomeWorkspace';
import { MyProjectsWorkspace } from './components/MyProjectsWorkspace';
import { SettingsModal } from './components/SettingsModal';
import {
  AgentMessage,
  MixerTrack,
  ProductionFormat,
  RemixArrangement,
  RemixStyle,
  SavedProject,
  SceneBreakdown,
  StudioNotification,
  TrackMode,
  WorkspaceTab,
} from './types';
import { getSavedFalKey, saveFalKey } from './utils/falClient';

const PROJECTS_STORAGE_KEY = 'sonox_saved_projects';

const INITIAL_TRACKS: MixerTrack[] = [
  { id: 1, name: 'Clean Vocals / Rap', role: 'Lead stem or uploaded phone recording', value: 85, muted: false, solo: false },
  { id: 2, name: 'Bollywood / DJ Beat', role: 'Kick, snare, and hi-hat groove', value: 75, muted: false, solo: false },
  { id: 3, name: 'Bass & Tabla', role: 'Sub-bass and pitched percussion', value: 64, muted: false, solo: false },
  { id: 4, name: 'Synth & FX', role: 'Analog chords and risers', value: 48, muted: false, solo: false },
  { id: 5, name: 'Backing Harmony', role: 'Warm octave pad layer', value: 52, muted: false, solo: false },
  { id: 6, name: 'Mastering & Echo', role: 'High-frequency shimmer and send', value: 68, muted: false, solo: false },
];

const INITIAL_MESSAGES: AgentMessage[] = [
  {
    id: 'init-1',
    role: 'assistant',
    text: 'Ready when you are. Share a beat mood, rap verse, or film scene idea and I will help shape the lyrics, dialogue, or 6-track mix.',
    timestamp: 'Ready',
  },
];

function loadInitialProjects(): SavedProject[] {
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
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [credits, setCredits] = useState<number>(180);

  // fal.ai API Key & Settings Modal
  const [falKey, setFalKey] = useState<string>(() => getSavedFalKey());
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);

  // Saved Projects State (persisted to localStorage)
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(() => loadInitialProjects());

  useEffect(() => {
    try {
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(savedProjects));
    } catch {
      // Ignore quota errors
    }
  }, [savedProjects]);

  // Shared Creative Inputs
  const [promptText, setPromptText] = useState<string>('');
  const [sceneTitle, setSceneTitle] = useState<string>('Scene 1: Family Confrontation');
  const [sceneDesc, setSceneDesc] = useState<string>('Warmly lit family living room in the evening.');
  const [dialogueText, setDialogueText] = useState<string>(
    '"Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga."'
  );
  const [filmFormat, setFilmFormat] = useState<ProductionFormat>('Movie');
  const [sceneBreakdown, setSceneBreakdown] = useState<SceneBreakdown | null>(null);

  // Audio Studio State
  const audioEngineRef = useRef<StudioAudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new StudioAudioEngine();
  }
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedDurationSec, setUploadedDurationSec] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [trackMode, setTrackMode] = useState<TrackMode>('4-Track');
  const [remixStyle, setRemixStyle] = useState<RemixStyle>('Bollywood DJ Remix');
  const [bpm, setBpm] = useState<number>(104);
  const [tracks, setTracks] = useState<MixerTrack[]>(INITIAL_TRACKS);
  const [lastArrangement, setLastArrangement] = useState<RemixArrangement | null>(null);

  // AI Director Conversation
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>(INITIAL_MESSAGES);

  // Modals & Utility Popovers
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [notifications, setNotifications] = useState<StudioNotification[]>([
    {
      id: 'n-1',
      title: 'Session Loaded',
      detail: 'Scene 1: Family Confrontation and 4-Track Console initialized.',
      time: 'Just now',
      unread: true,
    },
  ]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const pushNotification = (title: string, detail: string) => {
    setNotifications((prev) => [
      {
        id: `n-${Date.now()}`,
        title,
        detail,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        unread: true,
      },
      ...prev,
    ]);
  };

  const handleSaveFalKey = (newKey: string) => {
    saveFalKey(newKey);
    setFalKey(newKey);
    if (newKey) {
      pushNotification('fal.ai Connected', 'API key saved for Studio Song, Remix, and Film generation.');
    }
  };

  const handleSaveProject = (project: SavedProject) => {
    setSavedProjects((prev) => [project, ...prev]);
  };

  const handleDeleteProject = (id: string) => {
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleOpenProjectInDesk = (project: SavedProject) => {
    if (project.category === 'film') {
      setSceneTitle(project.title);
      if (project.format) setFilmFormat(project.format);
      setActiveTab('film');
    } else {
      if (project.bpm) setBpm(project.bpm);
      if (project.style) setRemixStyle(project.style as RemixStyle);
      setActiveTab('studio');
    }
  };

  const handleOpenNotifications = () => {
    setNotificationsOpen((prev) => !prev);
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !audioEngineRef.current) return;
    setUploadError(null);
    try {
      const duration = await audioEngineRef.current.loadAudioFile(file);
      setUploadedFileName(file.name);
      setUploadedDurationSec(duration);
      setActiveTab('studio');
      pushNotification('Audio Imported', `${file.name} loaded into Track 1.`);
    } catch {
      setUploadError('Could not decode this audio file. Try MP3, WAV, M4A, or OGG.');
    } finally {
      e.target.value = '';
    }
  };

  const handleClearUpload = () => {
    audioEngineRef.current?.clearUploadedAudio();
    setUploadedFileName(null);
    setUploadedDurationSec(null);
  };

  const handlePromptSubmit = () => {
    if (promptText.trim()) {
      setDialogueText(`"${promptText.trim()}"`);
    }
    setActiveTab('film');
  };

  const handleGenerateSongFromPrompt = () => {
    setActiveTab('studio');
  };

  const updateTrackValue = (id: number, newValue: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, value: newValue, muted: false } : t))
    );
  };

  const toggleMute = (id: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, muted: !t.muted } : t))
    );
  };

  const toggleSolo = (id: number) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, solo: !t.solo } : t))
    );
  };

  const applyArrangement = (plan: RemixArrangement) => {
    setLastArrangement(plan);
    setBpm(plan.bpm);
    if (Array.isArray(plan.trackLevels) && plan.trackLevels.length > 0) {
      setTracks((prev) =>
        prev.map((t, idx) => ({
          ...t,
          value: Math.max(20, Math.min(100, plan.trackLevels[idx] ?? t.value)),
          muted: false,
        }))
      );
    }
  };

  const handleSelectTool = (options: {
    tab: WorkspaceTab;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: TrackMode;
    presetPrompt?: string;
  }) => {
    if (options.format) setFilmFormat(options.format);
    if (options.remixStyle) setRemixStyle(options.remixStyle);
    if (options.trackMode) setTrackMode(options.trackMode);
    if (options.presetPrompt) setPromptText(options.presetPrompt);
    setActiveTab(options.tab);
  };

  const handleLoadFeaturedSession = (session: 'console' | 'family' | 'stage' | 'vinyl') => {
    if (session === 'console') {
      setTrackMode('6-Track');
      setActiveTab('studio');
    } else if (session === 'family') {
      setFilmFormat('Movie');
      setSceneTitle('Scene 1: Family Confrontation');
      setSceneDesc('Warmly lit family living room in the evening.');
      setDialogueText('"Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga."');
      setActiveTab('film');
    } else if (session === 'stage') {
      setFilmFormat('Music Video');
      setSceneTitle('Midnight Soundstage Performance');
      setSceneDesc('Atmospheric studio soundstage with warm tungsten haze and single mic stand.');
      setDialogueText('"Raat ki khamoshi mein bas meri awaaz aur yeh beat goonjti hai."');
      setActiveTab('film');
    } else if (session === 'vinyl') {
      setRemixStyle('Bollywood DJ Remix');
      setTrackMode('6-Track');
      setBpm(104);
      setActiveTab('studio');
    }
  };

  const searchableItems = useMemo(
    () => [
      { label: 'Overview & Prompt Desk', category: 'Workspace', action: () => setActiveTab('home') },
      { label: '4-Track & 6-Track Audio Studio', category: 'Audio', action: () => setActiveTab('studio') },
      { label: 'Bollywood DJ Remix Preset', category: 'Audio', action: () => { setRemixStyle('Bollywood DJ Remix'); setActiveTab('studio'); } },
      { label: 'Desi Hip-Hop/Rap Preset', category: 'Audio', action: () => { setRemixStyle('Desi Hip-Hop/Rap'); setActiveTab('studio'); } },
      { label: 'Tabla & Film Preset', category: 'Audio', action: () => { setRemixStyle('Tabla & Film'); setActiveTab('studio'); } },
      { label: 'Trap Groove Preset', category: 'Audio', action: () => { setRemixStyle('Trap'); setActiveTab('studio'); } },
      { label: 'Scene 1: Family Confrontation', category: 'Film', action: () => handleLoadFeaturedSession('family') },
      { label: 'Midnight Soundstage Music Video', category: 'Film', action: () => handleLoadFeaturedSession('stage') },
      { label: 'AI Creative Director Chat', category: 'Director', action: () => setActiveTab('agent') },
      { label: 'My Projects Library', category: 'Projects', action: () => setActiveTab('projects') },
      { label: 'fal.ai API Settings', category: 'Settings', action: () => setSettingsOpen(true) },
      { label: 'Upload Audio / Rap Recording', category: 'Action', action: () => fileInputRef.current?.click() },
    ],
    []
  );

  const filteredSearch = searchableItems.filter(
    (item) =>
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const navItems: {
    id: WorkspaceTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ size?: number }>;
  }[] = [
    { id: 'home', label: 'Overview', mobileLabel: 'Home', icon: Home },
    { id: 'studio', label: 'Audio Studio', mobileLabel: 'Studio', icon: Sliders },
    { id: 'film', label: 'Film Scenes', mobileLabel: 'Film', icon: Film },
    { id: 'agent', label: 'AI Director', mobileLabel: 'Director', icon: Bot },
    { id: 'projects', label: 'My Projects', mobileLabel: 'My Projects', icon: FolderOpen },
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0E] text-[#F4F4F6] flex flex-col">
      {/* Hidden Audio Upload Input */}
      <input
        type="file"
        accept="audio/*"
        ref={fileInputRef}
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 h-[54px] md:h-16 bg-[#0B0B0E]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F4F4F6] whitespace-nowrap shrink-0 text-left"
          >
            SONOX
          </button>

          {/* Zone 2: Single-line Desktop Navigation */}
          <nav aria-label="Primary studio navigation" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-[#F4F4F6]' : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#E5A93C] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Upload Audio + Settings Gear Icon */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] md:min-h-[42px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Upload size={15} />
              <span>Upload Audio</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open fal.ai API Settings"
              title="fal.ai API Settings"
              className="min-h-[40px] min-w-[40px] md:min-h-[42px] md:min-w-[42px] inline-flex items-center justify-center rounded-lg bg-[#141418] hover:bg-[#1E1E24] border border-white/[0.12] text-[#D4D4DC] hover:text-[#F4F4F6] transition-colors relative shrink-0"
            >
              <Settings size={17} />
              {falKey.trim().length > 0 && (
                <span
                  aria-label="fal.ai connected"
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400"
                />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24 md:pb-10 space-y-6">
        {/* Workspace Utility Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-1">
          <div className="text-xs text-[#8E8E98] flex items-center gap-2">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span className="text-[#D4D4DC] font-medium">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 relative">
            {falKey.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/20 border border-emerald-500/35 text-xs font-semibold text-emerald-300 transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 size={13} className="text-emerald-400" />
                <span>AI Studio Connected</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search studio tools and sessions"
              className="min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] text-xs text-[#C8C8D2] transition-colors whitespace-nowrap shrink-0"
            >
              <Search size={14} />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={handleOpenNotifications}
              aria-label="Open studio notifications"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] text-xs text-[#C8C8D2] transition-colors relative"
            >
              <Bell size={14} />
              {unreadCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-[#E5A93C]">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCreditsModalOpen(true)}
              className="min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] text-xs font-mono tabular-nums text-[#E5A93C] transition-colors whitespace-nowrap shrink-0"
            >
              {credits} credits
            </button>

            {/* Notifications Popover */}
            {notificationsOpen && (
              <div className="absolute right-0 top-12 z-40 w-80 rounded-2xl bg-[#141418] border border-white/[0.12] shadow-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F4F6]">Studio Activity</span>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(false)}
                    aria-label="Close notifications"
                    className="text-[#8E8E98] hover:text-[#F4F4F6] p-1"
                  >
                    <X size={14} />
                  </button>
                </div>
                <div className="divide-y divide-white/[0.06] max-h-60 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#F4F4F6]">{n.title}</span>
                        <span className="font-mono tabular-nums text-[11px] text-[#8E8E98]">{n.time}</span>
                      </div>
                      <p className="text-xs text-[#9E9EA8]">{n.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {uploadError && (
          <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/30 text-xs text-rose-200 flex items-center justify-between">
            <span>{uploadError}</span>
            <button type="button" onClick={() => setUploadError(null)} className="text-rose-200 hover:text-white">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Active Workspace View */}
        {activeTab === 'home' && (
          <HomeWorkspace
            promptText={promptText}
            onPromptChange={setPromptText}
            onPromptSubmit={handlePromptSubmit}
            onGenerateSongFromPrompt={handleGenerateSongFromPrompt}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onSelectTool={handleSelectTool}
            onLoadFeaturedSession={handleLoadFeaturedSession}
          />
        )}

        {activeTab === 'studio' && audioEngineRef.current && (
          <AudioStudioWorkspace
            audioEngine={audioEngineRef.current}
            uploadedFileName={uploadedFileName}
            uploadedDurationSec={uploadedDurationSec}
            onTriggerUpload={() => fileInputRef.current?.click()}
            onClearUpload={handleClearUpload}
            tracks={tracks}
            trackMode={trackMode}
            onTrackModeChange={setTrackMode}
            onUpdateTrackValue={updateTrackValue}
            onToggleMute={toggleMute}
            onToggleSolo={toggleSolo}
            remixStyle={remixStyle}
            onRemixStyleChange={setRemixStyle}
            bpm={bpm}
            onBpmChange={setBpm}
            credits={credits}
            onDeductCredits={(amt) => setCredits((c) => Math.max(0, c - amt))}
            onApplyArrangement={applyArrangement}
            lastArrangement={lastArrangement}
            onNotify={pushNotification}
            falKey={falKey}
            onOpenSettings={() => setSettingsOpen(true)}
            onSaveProject={handleSaveProject}
            initialPrompt={promptText}
          />
        )}

        {activeTab === 'film' && (
          <FilmSceneWorkspace
            sceneTitle={sceneTitle}
            onSceneTitleChange={setSceneTitle}
            sceneDesc={sceneDesc}
            onSceneDescChange={setSceneDesc}
            dialogueText={dialogueText}
            onDialogueTextChange={setDialogueText}
            format={filmFormat}
            onFormatChange={setFilmFormat}
            promptHint={promptText}
            breakdown={sceneBreakdown}
            onBreakdownGenerated={setSceneBreakdown}
            credits={credits}
            onDeductCredits={(amt) => setCredits((c) => Math.max(0, c - amt))}
            onNotify={pushNotification}
            falKey={falKey}
            onOpenSettings={() => setSettingsOpen(true)}
            onSaveProject={handleSaveProject}
          />
        )}

        {activeTab === 'agent' && (
          <AgentWorkspace
            messages={agentMessages}
            onAddMessages={(u, a) => setAgentMessages((prev) => [...prev, u, a])}
            studioContext={`Scene: ${sceneTitle} | Dialogue: ${dialogueText} | Audio: ${uploadedFileName || 'Built-in motif'} (${remixStyle}, ${bpm} BPM)`}
            onSendToFilm={(text) => {
              setDialogueText(text.slice(0, 260));
              setActiveTab('film');
            }}
            onSendToStudio={() => setActiveTab('studio')}
          />
        )}

        {activeTab === 'projects' && (
          <MyProjectsWorkspace
            projects={savedProjects}
            onDeleteProject={handleDeleteProject}
            onOpenInStudio={handleOpenProjectInDesk}
            onGoCreate={(target) => setActiveTab(target)}
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar (5 tabs including My Projects) */}
      <nav
        aria-label="Mobile studio navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-[#0B0B0E]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center px-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors px-1 ${
                active ? 'text-[#E5A93C]' : 'text-[#8E8E98]'
              }`}
            >
              <Icon size={18} />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-full">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* fal.ai Settings Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        savedKey={falKey}
        onClose={() => setSettingsOpen(false)}
        onSaveKey={handleSaveFalKey}
      />

      {/* Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#141418] border border-white/[0.12] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.08]">
              <Search size={16} className="text-[#8E8E98]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to studio tool, preset, or scene..."
                className="flex-1 bg-transparent text-sm text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8E8E98] hover:text-[#F4F4F6]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
              {filteredSearch.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    item.action();
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-left hover:bg-[#1C1C22] transition-colors"
                >
                  <span className="text-sm text-[#F4F4F6]">{item.label}</span>
                  <span className="text-xs text-[#8E8E98]">{item.category}</span>
                </button>
              ))}
              {filteredSearch.length === 0 && (
                <div className="p-6 text-center text-xs text-[#8E8E98]">
                  No matching studio tools found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Credits Modal */}
      {creditsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
          onClick={() => setCreditsModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#141418] border border-white/[0.12] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F4F4F6]">Studio Credits</h2>
              <button
                type="button"
                onClick={() => setCreditsModalOpen(false)}
                aria-label="Close credits modal"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8E8E98] hover:text-[#F4F4F6]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 rounded-xl bg-[#0D0D10] border border-white/[0.08] space-y-1">
              <div className="text-xs text-[#8E8E98]">Available Balance</div>
              <div className="font-mono tabular-nums text-2xl font-bold text-[#E5A93C]">
                {credits} credits
              </div>
              <p className="text-xs text-[#9E9EA8] pt-1">
                Each AI scene breakdown or fal.ai generation uses 10 session credits. Audio playback and WAV export are unlimited.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCredits((c) => c + 100);
                  pushNotification('Credits Topped Up', 'Added 100 session credits.');
                  setCreditsModalOpen(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors"
              >
                Add 100 Session Credits
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
