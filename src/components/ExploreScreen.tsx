import React from 'react';
import { Film, Mic, Music, Sparkles, Sliders } from 'lucide-react';
import { MobileScreen, ProductionFormat, RemixStyle, TrackMode } from '../types';

interface ExploreScreenProps {
  onSelectPreset: (opts: {
    screen: MobileScreen;
    format?: ProductionFormat;
    remixStyle?: RemixStyle;
    trackMode?: TrackMode;
    sceneTitle?: string;
    sceneDesc?: string;
    dialogue?: string;
  }) => void;
}

const EXPLORE_PRESETS = [
  {
    id: 'bollywood-dj',
    title: 'Neon Heartbeat · Bollywood DJ Remix',
    category: 'Vocal Mix',
    desc: 'Load 6-track Bollywood dholki & club drop mixer ready for your vocal upload.',
    image: '/src/assets/images/studio_console_hero_1796156910983.jpg',
    icon: Sliders,
    opts: {
      screen: 'studio' as MobileScreen,
      trackMode: '6-Track' as TrackMode,
      remixStyle: 'Bollywood DJ Remix' as RemixStyle,
    },
  },
  {
    id: 'family-drama',
    title: 'Scene 1: Family Confrontation',
    category: 'Movie Scene',
    desc: 'Warm evening living room scene with emotional Hindi/Hinglish dialogue.',
    image: '/src/assets/images/scene_family_confrontation_1796156911701.jpg',
    icon: Film,
    opts: {
      screen: 'film' as MobileScreen,
      format: 'Movie' as ProductionFormat,
      sceneTitle: 'Scene 1: Family Confrontation',
      sceneDesc: 'Warmly lit family living room in the evening.',
      dialogue: '"Yeh ghar hum sab ka hai, aur main is parivaar ko bikharne nahi dunga."',
    },
  },
  {
    id: 'midnight-echoes',
    title: 'The Midnight Echoes · Music Video',
    category: 'Music Video',
    desc: 'Atmospheric soundstage lighting treatment for live vocal & rap performances.',
    image: '/src/assets/images/music_video_stage_1796156911605.jpg',
    icon: Music,
    opts: {
      screen: 'film' as MobileScreen,
      format: 'Music Video' as ProductionFormat,
      sceneTitle: 'The Midnight Echoes',
      sceneDesc: 'Atmospheric soundstage with warm amber backlight and studio haze.',
      dialogue: '"Raat ke is sannate mein, bas meri awaaz goonjegi."',
    },
  },
  {
    id: 'desi-rap',
    title: 'Desi Hip-Hop / Rap Stem Session',
    category: '4-Track Studio',
    desc: 'Punchy 808 sub-bass, tabla groove, and clean vocal clarity chain.',
    image: '/src/assets/images/vinyl_master_cover_1796156912219.jpg',
    icon: Mic,
    opts: {
      screen: 'studio' as MobileScreen,
      trackMode: '4-Track' as TrackMode,
      remixStyle: 'Desi Hip-Hop/Rap' as RemixStyle,
    },
  },
];

export const ExploreScreen: React.FC<ExploreScreenProps> = ({ onSelectPreset }) => {
  return (
    <div className="flex-1 overflow-y-auto px-4 pt-5 pb-28 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Explore</h1>
          <p className="text-xs text-gray-400">
            Tap any curated SONOX template to open it in Studio or Film.
          </p>
        </div>
        <div className="w-9 h-9 rounded-full bg-[#1C1630] border border-purple-500/35 flex items-center justify-center text-purple-300">
          <Sparkles size={16} />
        </div>
      </div>

      <div className="space-y-3.5">
        {EXPLORE_PRESETS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectPreset(item.opts)}
              className="w-full text-left rounded-2xl overflow-hidden bg-[#141022] border border-purple-500/25 hover:border-fuchsia-400/60 transition group"
            >
              <div className="relative h-36 w-full overflow-hidden bg-[#0D0B14]">
                <img
                  src={item.image}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141022] via-black/30 to-transparent" />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-purple-200 inline-flex items-center gap-1.5">
                  <Icon size={12} className="text-fuchsia-300" />
                  <span>{item.category}</span>
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <h2 className="font-display text-sm font-bold text-white">{item.title}</h2>
                <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
