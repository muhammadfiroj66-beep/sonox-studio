import React, { useState } from 'react';
import {
  Bell,
  Clapperboard,
  Crown,
  Film,
  ImagePlus,
  Megaphone,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Upload,
  Video,
  ArrowUp,
  ChevronRight,
  AudioLines,
} from 'lucide-react';
import { MobileScreen, ProductionFormat, RemixStyle, TrackMode } from '../types';

interface HomeScreenProps {
  promptText: string;
  onPromptChange: (val: string) => void;
  onSubmitPrompt: () => void;
  onTriggerAudioUpload: () => void;
  onTriggerPhotoUpload: () => void;
  hasUploadedAudio: boolean;
  uploadedAudioName: string;
  uploadedPhotoCount: number;
  isRecording: boolean;
  onToggleRecord: () => void;
  unreadNotifications: number;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onOpenProModal: () => void;
  falConnected: boolean;
  onOpenTool: (opts: {
    screen: MobileScreen;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: TrackMode;
  }) => void;
  playingPreviewId: string | null;
  onTogglePreview: (id: 'neon' | 'echoes') => void;
}

const CONSOLE_THUMB = '/src/assets/images/studio_console_hero_1796156910983.jpg';
const STAGE_THUMB = '/src/assets/images/music_video_stage_1796156911605.jpg';

export const HomeScreen: React.FC<HomeScreenProps> = ({
  promptText,
  onPromptChange,
  onSubmitPrompt,
  onTriggerAudioUpload,
  onTriggerPhotoUpload,
  hasUploadedAudio,
  uploadedAudioName,
  uploadedPhotoCount,
  isRecording,
  onToggleRecord,
  unreadNotifications,
  onOpenSearch,
  onOpenNotifications,
  onOpenSettings,
  onOpenProModal,
  falConnected,
  onOpenTool,
  playingPreviewId,
  onTogglePreview,
}) => {
  const [showAllHint, setShowAllHint] = useState(false);

  const featureGrid = [
    {
      label: 'Create Song',
      icon: Music,
      bg: 'from-[#231942] via-[#1B1336] to-[#120E24]',
      glow: 'text-cyan-300',
      ring: 'from-cyan-400/35 via-purple-500/35 to-fuchsia-500/35',
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '4-Track', remixStyle: 'Bollywood DJ Remix' }),
    },
    {
      label: 'Music Video',
      icon: Video,
      bg: 'from-[#3B154E] via-[#27113A] to-[#130E24]',
      glow: 'text-fuchsia-300',
      ring: 'from-fuchsia-400/35 via-purple-500/35 to-pink-500/35',
      onClick: () => onOpenTool({ screen: 'film', format: 'Music Video' }),
    },
    {
      label: 'Vocal Mix',
      icon: Mic,
      bg: 'from-[#221646] via-[#171232] to-[#120E24]',
      glow: 'text-purple-300',
      ring: 'from-purple-400/35 via-indigo-500/35 to-fuchsia-500/35',
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '6-Track', remixStyle: 'Original Studio Master' }),
    },
    {
      label: '4-Track Studio',
      icon: Sliders,
      bg: 'from-[#182247] via-[#141733] to-[#120E24]',
      glow: 'text-indigo-300',
      ring: 'from-indigo-400/35 via-purple-500/35 to-cyan-500/35',
      onClick: () => onOpenTool({ screen: 'studio', trackMode: '4-Track' }),
    },
    {
      label: 'Movie',
      icon: Film,
      bg: 'from-[#3D1B38] via-[#24132C] to-[#120E24]',
      glow: 'text-pink-300',
      ring: 'from-pink-400/35 via-purple-500/35 to-amber-500/35',
      onClick: () => onOpenTool({ screen: 'film', format: 'Movie' }),
    },
    {
      label: 'Trailer',
      icon: Clapperboard,
      bg: 'from-[#311548] via-[#1E1233] to-[#120E24]',
      glow: 'text-violet-300',
      ring: 'from-violet-400/35 via-pink-500/35 to-purple-500/35',
      onClick: () => onOpenTool({ screen: 'film', format: 'Trailer' }),
    },
    {
      label: 'Ad Video',
      icon: Megaphone,
      bg: 'from-[#2A1F46] via-[#1B1533] to-[#120E24]',
      glow: 'text-amber-300',
      ring: 'from-amber-400/35 via-purple-500/35 to-pink-500/35',
      onClick: () => onOpenTool({ screen: 'film', format: 'Ad Video' }),
    },
    {
      label: 'AI Story',
      icon: Sparkles,
      bg: 'from-[#17284B] via-[#161536] to-[#120E24]',
      glow: 'text-sky-300',
      ring: 'from-sky-400/35 via-purple-500/35 to-fuchsia-500/35',
      onClick: () => onOpenTool({ screen: 'agent', format: 'AI Story' }),
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 pt-4 pb-28 space-y-5">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex flex-col leading-none shrink-0">
          <span className="font-display text-[26px] font-extrabold tracking-tight bg-gradient-to-r from-[#B36BFF] via-[#D946EF] to-[#EC4899] bg-clip-text text-transparent">
            SONOX
          </span>
          <div className="flex items-center gap-1 mt-0.5 pl-3">
            <span className="text-[10px] tracking-[0.26em] font-semibold text-purple-200/80">
              STUDIO
            </span>
            <AudioLines size={13} className="text-purple-400" />
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search studio"
            className="w-9 h-9 rounded-full bg-[#191528] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white transition"
          >
            <Search size={16} />
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="w-9 h-9 rounded-full bg-[#191528] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white relative transition"
          >
            <Bell size={16} />
            {unreadNotifications > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center">
                {unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings and fal.ai API key"
            className="w-9 h-9 rounded-full bg-[#191528] border border-white/10 flex items-center justify-center text-gray-300 hover:text-white relative transition"
          >
            <Settings size={16} />
            {falConnected && (
              <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProModal}
            className="h-9 px-3.5 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#C026D3] to-[#EC4899] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_0_20px_rgba(217,70,239,0.45)] whitespace-nowrap shrink-0"
          >
            <Crown size={14} className="text-amber-300 fill-amber-300" />
            <span>PRO</span>
          </button>
        </div>
      </header>

      {/* Main Prompt Card */}
      <section className="space-y-3">
        <h1 className="font-display text-[22px] font-bold tracking-tight text-white">
          What are we making today?
        </h1>

        <div className="p-[1.5px] rounded-2xl bg-gradient-to-br from-[#A855F7]/70 via-[#7C3AED]/40 to-[#EC4899]/70 shadow-[0_0_28px_rgba(168,85,247,0.2)]">
          <div className="rounded-[15px] bg-[#141022] px-4 pt-3.5 pb-3 space-y-2.5">
            {(hasUploadedAudio || uploadedPhotoCount > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {hasUploadedAudio && (
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/35 text-[11px] font-medium text-purple-200 truncate max-w-[200px]">
                    Audio: {uploadedAudioName}
                  </span>
                )}
                {uploadedPhotoCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-500/20 border border-fuchsia-400/35 text-[11px] font-medium text-fuchsia-200">
                    {uploadedPhotoCount} Actor Photo{uploadedPhotoCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}

            <textarea
              rows={2}
              value={promptText}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="Upload your vocal audio, describe your song or film..."
              className="w-full bg-transparent text-[15px] text-gray-100 placeholder-gray-400/80 focus:outline-none resize-none leading-snug"
            />
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleRecord}
                  aria-label={isRecording ? 'Stop voice prompt' : 'Speak prompt or record'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                    isRecording
                      ? 'bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.65)] animate-pulse'
                      : 'bg-white/5 hover:bg-white/10 text-gray-300'
                  }`}
                >
                  {isRecording ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
                <button
                  type="button"
                  onClick={onTriggerAudioUpload}
                  aria-label="Upload vocal audio file"
                  className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-300 transition"
                >
                  <Upload size={17} />
                </button>
                <button
                  type="button"
                  onClick={onTriggerPhotoUpload}
                  aria-label="Upload actor photo or photos"
                  className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-300 transition"
                >
                  <ImagePlus size={17} />
                </button>
                {isRecording && (
                  <span className="text-xs font-medium text-rose-300">Listening...</span>
                )}
              </div>

              <button
                type="button"
                onClick={onSubmitPrompt}
                aria-label="Send prompt"
                className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shadow-[0_0_18px_rgba(168,85,247,0.55)] active:scale-95 transition"
              >
                <ArrowUp size={18} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4x2 Glossy Feature Grid */}
      <section className="grid grid-cols-4 gap-2.5">
        {featureGrid.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="group relative rounded-2xl overflow-hidden bg-[#151125] border border-purple-500/25 hover:border-fuchsia-400/60 p-2 flex flex-col items-center justify-between min-h-[96px] shadow-[0_6px_18px_rgba(0,0,0,0.45)] active:scale-[0.97] transition"
            >
              {/* Glossy dark-neon thumbnail illustration */}
              <div
                className={`w-full h-12 rounded-xl bg-gradient-to-br ${item.bg} relative overflow-hidden flex items-center justify-center border border-white/10`}
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-tr ${item.ring} opacity-50 blur-[6px]`}
                  aria-hidden="true"
                />
                <div className="relative z-10 w-8 h-8 rounded-lg bg-black/40 backdrop-blur-sm border border-white/15 flex items-center justify-center">
                  <Icon size={17} className={item.glow} />
                </div>
              </div>
              <span className="text-[11px] font-semibold text-gray-100 leading-tight text-center mt-1.5 line-clamp-2">
                {item.label}
              </span>
            </button>
          );
        })}
      </section>

      {/* Continue Creating Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[17px] font-bold text-white">
            Continue creating
          </h2>
          <button
            type="button"
            onClick={() => {
              setShowAllHint(true);
              onOpenTool({ screen: 'files' });
            }}
            className="text-xs font-medium text-gray-300 hover:text-white inline-flex items-center gap-0.5"
          >
            <span>See all</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Card 1: Neon Heartbeat (Vocal Mix) */}
          <div className="relative rounded-2xl overflow-hidden border border-purple-500/25 bg-[#151125] aspect-[16/15] group">
            <img
              src={CONSOLE_THUMB}
              alt="Neon Heartbeat Vocal Mix"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover brightness-90 group-hover:scale-105 transition duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0B14] via-[#0D0B14]/30 to-transparent" />
            <button
              type="button"
              onClick={() => onTogglePreview('neon')}
              aria-label="Play Neon Heartbeat Vocal Mix"
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="w-11 h-11 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#120E24] shadow-[0_0_20px_rgba(168,85,247,0.5)]">
                {playingPreviewId === 'neon' ? (
                  <Pause size={18} className="fill-current" />
                ) : (
                  <Play size={18} className="fill-current ml-0.5" />
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenTool({ screen: 'studio', trackMode: '6-Track', remixStyle: 'Bollywood DJ Remix' })}
              className="absolute inset-x-0 bottom-0 p-2.5 text-left"
            >
              <div className="text-xs font-bold text-white leading-tight">
                Neon Heartbeat
              </div>
              <div className="text-[11px] text-purple-200/80">(Vocal Mix)</div>
            </button>
          </div>

          {/* Card 2: The Midnight Echoes (Trailer) */}
          <div className="relative rounded-2xl overflow-hidden border border-purple-500/25 bg-[#151125] aspect-[16/15] group">
            <img
              src={STAGE_THUMB}
              alt="The Midnight Echoes Trailer"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover brightness-90 group-hover:scale-105 transition duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0B14] via-[#0D0B14]/30 to-transparent" />
            <button
              type="button"
              onClick={() => onTogglePreview('echoes')}
              aria-label="Play The Midnight Echoes Trailer"
              className="absolute inset-0 flex items-center justify-center"
            >
              <div className="w-11 h-11 rounded-full bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#120E24] shadow-[0_0_20px_rgba(236,72,153,0.45)]">
                {playingPreviewId === 'echoes' ? (
                  <Pause size={18} className="fill-current" />
                ) : (
                  <Play size={18} className="fill-current ml-0.5" />
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onOpenTool({ screen: 'film', format: 'Trailer' })}
              className="absolute inset-x-0 bottom-0 p-2.5 text-left"
            >
              <div className="text-xs font-bold text-white leading-tight">
                The Midnight Echoes
              </div>
              <div className="text-[11px] text-purple-200/80">(Trailer)</div>
            </button>
          </div>
        </div>
      </section>

      {showAllHint && <span className="sr-only">Opening My Files</span>}
    </div>
  );
};
