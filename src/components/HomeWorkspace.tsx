import React from 'react';
import {
  ArrowUp,
  Clapperboard,
  Film,
  Megaphone,
  Mic2,
  Music,
  Sliders,
  Sparkles,
  Upload,
  Video,
} from 'lucide-react';
import { ProductionFormat, RemixStyle, WorkspaceTab } from '../types';

interface HomeWorkspaceProps {
  promptText: string;
  onPromptChange: (val: string) => void;
  onPromptSubmit: () => void;
  onGenerateSongFromPrompt: () => void;
  onTriggerUpload: () => void;
  onSelectTool: (options: {
    tab: WorkspaceTab;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: '4-Track' | '6-Track';
    presetPrompt?: string;
  }) => void;
  onLoadFeaturedSession: (session: 'console' | 'family' | 'stage' | 'vinyl') => void;
}

const STUDIO_CONSOLE_IMG = '/src/assets/images/studio_console_hero_1796156910983.jpg';
const FAMILY_SCENE_IMG = '/src/assets/images/scene_family_confrontation_1796156911701.jpg';
const MUSIC_STAGE_IMG = '/src/assets/images/music_video_stage_1796156911605.jpg';
const VINYL_COVER_IMG = '/src/assets/images/vinyl_master_cover_1796156912219.jpg';

export const HomeWorkspace: React.FC<HomeWorkspaceProps> = ({
  promptText,
  onPromptChange,
  onPromptSubmit,
  onGenerateSongFromPrompt,
  onTriggerUpload,
  onSelectTool,
  onLoadFeaturedSession,
}) => {
  const studioTools = [
    {
      label: 'Create Song',
      sub: 'Beat & arrangement',
      icon: Music,
      onClick: () => onSelectTool({ tab: 'studio', remixStyle: 'Bollywood DJ Remix', trackMode: '4-Track' }),
    },
    {
      label: 'Music Video',
      sub: 'Visual treatment',
      icon: Video,
      onClick: () => onSelectTool({ tab: 'film', format: 'Music Video' }),
    },
    {
      label: 'Vocal Mix',
      sub: '6-track stem balance',
      icon: Mic2,
      onClick: () => onSelectTool({ tab: 'studio', trackMode: '6-Track', remixStyle: 'Desi Hip-Hop/Rap' }),
    },
    {
      label: '4-Track Studio',
      sub: 'Live synth & audio',
      icon: Sliders,
      onClick: () => onSelectTool({ tab: 'studio', trackMode: '4-Track' }),
    },
    {
      label: 'Movie Scene',
      sub: 'Script & shot list',
      icon: Film,
      onClick: () => onSelectTool({ tab: 'film', format: 'Movie' }),
    },
    {
      label: 'Trailer Cut',
      sub: 'Pacing & score cue',
      icon: Clapperboard,
      onClick: () => onSelectTool({ tab: 'film', format: 'Trailer' }),
    },
    {
      label: 'Ad Video',
      sub: '30s brand spot',
      icon: Megaphone,
      onClick: () => onSelectTool({ tab: 'film', format: 'Ad Video' }),
    },
    {
      label: 'AI Story',
      sub: 'Dialogue & lyrics',
      icon: Sparkles,
      onClick: () =>
        onSelectTool({
          tab: 'agent',
          presetPrompt: 'Help me craft an emotional Hindi/English story hook and chorus.',
        }),
    },
  ];

  return (
    <div className="space-y-10 pb-8">
      {/* Hero Split: Creative Prompt Desk + Studio Visual */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#141418] border border-white/[0.08] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium tracking-wider uppercase text-[#E5A93C]">
              Audio Mastering &amp; Film Direction
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[#F4F4F6] leading-[1.12] [text-wrap:balance]">
              What are we making today?
            </h1>
            <p className="text-sm sm:text-base text-[#9E9EA8] max-w-xl leading-relaxed">
              Write a song idea or dialogue, upload a vocal recording from your phone, or direct a film scene powered by fal.ai.
            </p>
          </div>

          {/* Prompt Console */}
          <div className="bg-[#0D0D10] border border-white/[0.1] focus-within:border-[#E5A93C]/70 rounded-xl p-4 transition-colors">
            <label htmlFor="home-creative-prompt" className="sr-only">
              Describe your song, dialogue, or film scene
            </label>
            <textarea
              id="home-creative-prompt"
              rows={3}
              value={promptText}
              onChange={(e) => onPromptChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  onPromptSubmit();
                }
              }}
              placeholder="Describe your song, dialogue, or film scene..."
              className="w-full bg-transparent text-sm sm:text-base text-[#F4F4F6] placeholder-[#6B6B76] focus:outline-none resize-none leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 mt-2 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={onTriggerUpload}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A1A20] hover:bg-[#23232B] border border-white/[0.09] text-xs font-medium text-[#E4E4EA] transition-colors whitespace-nowrap shrink-0"
              >
                <Upload size={15} className="text-[#E5A93C]" />
                <span>Upload Audio / Rap</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onGenerateSongFromPrompt}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.1] text-xs font-semibold text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
                >
                  <Music size={14} className="text-[#E5A93C]" />
                  <span>Studio Song</span>
                </button>
                <button
                  type="button"
                  onClick={onPromptSubmit}
                  aria-label="Open prompt in Film & Scene Director"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Direct Scene</span>
                  <ArrowUp size={15} className="rotate-45" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Visual Anchor Card */}
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#141418] min-h-[260px] flex flex-col justify-end">
          <img
            src={STUDIO_CONSOLE_IMG}
            alt="SONOX analog mastering console and condenser microphone"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/55 to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 p-6 space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#D4D4DC]">
              <span>Master Bus</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">44.1 kHz / 16-bit WAV</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#F4F4F6]">
              4-Track &amp; 6-Track Live Console
            </h2>
            <p className="text-xs text-[#B5B5C0] leading-relaxed">
              Mix uploaded vocals with synthesized tabla, bass, and analog chords, then remix or export cleanly.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onLoadFeaturedSession('console')}
                className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 backdrop-blur-sm border border-white/15 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                Launch Audio Console
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8 Studio Production Tools */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F4F4F6]">
            Production Workflows
          </h2>
          <span className="text-xs text-[#8E8E98]">Select a discipline to open its desk</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {studioTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                onClick={tool.onClick}
                className="group min-h-[104px] flex flex-col items-start justify-between p-4 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] hover:border-[#E5A93C]/50 text-left transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-[#1E1E24] group-hover:bg-[#E5A93C]/15 flex items-center justify-center text-[#D4D4DC] group-hover:text-[#E5A93C] transition-colors">
                  <Icon size={18} />
                </div>
                <div className="space-y-0.5 w-full">
                  <div className="text-xs sm:text-sm font-semibold text-[#F4F4F6] truncate">
                    {tool.label}
                  </div>
                  <div className="text-[11px] text-[#8E8E98] truncate">{tool.sub}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Sessions Showcase */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#F4F4F6]">
            Ready-to-Edit Sessions
          </h2>
          <span className="text-xs text-[#8E8E98]">Click any session to load into the workspace</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onLoadFeaturedSession('family')}
            className="group text-left rounded-2xl overflow-hidden border border-white/[0.08] hover:border-[#E5A93C]/50 bg-[#141418] flex flex-col transition-colors"
          >
            <div className="relative h-48 w-full bg-[#191920] overflow-hidden">
              <img
                src={FAMILY_SCENE_IMG}
                alt="Scene 1 Family Confrontation living room set"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#141418] via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>
            <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs text-[#8E8E98]">
                  <span>Movie Scene</span>
                  <span aria-hidden="true"> · </span>
                  <span>Hindi / Hinglish</span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F6]">
                  Scene 1: Family Confrontation
                </h3>
                <p className="text-xs text-[#9E9EA8] line-clamp-2 leading-relaxed">
                  &ldquo;Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga.&rdquo;
                </p>
              </div>
              <span className="pt-2 text-xs font-medium text-[#E5A93C]">Open in Film Director</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onLoadFeaturedSession('stage')}
            className="group text-left rounded-2xl overflow-hidden border border-white/[0.08] hover:border-[#E5A93C]/50 bg-[#141418] flex flex-col transition-colors"
          >
            <div className="relative h-48 w-full bg-[#191920] overflow-hidden">
              <img
                src={MUSIC_STAGE_IMG}
                alt="Live music video soundstage with warm backlight"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#141418] via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>
            <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs text-[#8E8E98]">
                  <span>Music Video</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">24 fps</span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F6]">
                  Midnight Soundstage Performance
                </h3>
                <p className="text-xs text-[#9E9EA8] line-clamp-2 leading-relaxed">
                  Tungsten haze lighting treatment and performance shot list for live vocal takes.
                </p>
              </div>
              <span className="pt-2 text-xs font-medium text-[#E5A93C]">Open Treatment</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onLoadFeaturedSession('vinyl')}
            className="group text-left rounded-2xl overflow-hidden border border-white/[0.08] hover:border-[#E5A93C]/50 bg-[#141418] flex flex-col transition-colors"
          >
            <div className="relative h-48 w-full bg-[#191920] overflow-hidden">
              <img
                src={VINYL_COVER_IMG}
                alt="Vinyl master and brushed aluminum audio interface"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#141418] via-transparent to-transparent"
                aria-hidden="true"
              />
            </div>
            <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="text-xs text-[#8E8E98]">
                  <span>Audio Remix</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">104 BPM</span>
                </div>
                <h3 className="font-display text-base font-semibold text-[#F4F4F6]">
                  Bollywood DJ &amp; Tabla Stem Mix
                </h3>
                <p className="text-xs text-[#9E9EA8] line-clamp-2 leading-relaxed">
                  Balanced 6-track vocal, tabla, sub-bass, and synth stems ready for your rap or vocal take.
                </p>
              </div>
              <span className="pt-2 text-xs font-medium text-[#E5A93C]">Load into Mixer</span>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
