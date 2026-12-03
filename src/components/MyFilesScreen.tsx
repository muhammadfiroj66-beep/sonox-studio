import React, { useState } from 'react';
import {
  Download,
  Film,
  FolderOpen,
  Music,
  Play,
  Sliders,
  Trash2,
} from 'lucide-react';
import { SavedProject } from '../types';
import { downloadMediaAsset } from '../utils/falClient';

interface MyFilesScreenProps {
  projects: SavedProject[];
  onDeleteProject: (id: string) => void;
  onOpenProject: (project: SavedProject) => void;
  onGoCreate: (target: 'studio' | 'film') => void;
}

export const MyFilesScreen: React.FC<MyFilesScreenProps> = ({
  projects,
  onDeleteProject,
  onOpenProject,
  onGoCreate,
}) => {
  const [filter, setFilter] = useState<'all' | 'song' | 'remix' | 'film'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [clipIndexById, setClipIndexById] = useState<Record<string, number>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const visible = filter === 'all' ? projects : projects.filter((p) => p.category === filter);

  const handleDownload = async (project: SavedProject) => {
    setDownloadingId(project.id);
    try {
      const safeName =
        project.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') ||
        'sonox_file';
      if (project.videoClips && project.videoClips.length > 1) {
        for (let i = 0; i < project.videoClips.length; i++) {
          await downloadMediaAsset(project.videoClips[i], `${safeName}_scene_${i + 1}.mp4`);
        }
      } else if (project.mediaUrl) {
        const ext =
          project.mediaKind === 'video' ? 'mp4' : project.mediaUrl.includes('.wav') ? 'wav' : 'mp3';
        await downloadMediaAsset(project.mediaUrl, `${safeName}.${ext}`);
      } else if (project.scriptText) {
        const blob = new Blob([project.scriptText], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${safeName}.txt`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 pt-5 pb-28 space-y-5">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-white">My Files</h1>
        <p className="text-xs text-gray-400">
          Your generated songs, vocal mixes, recordings, and film videos.
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', label: 'All Files' },
            { id: 'song', label: 'Songs' },
            { id: 'remix', label: 'Vocal Mixes' },
            { id: 'film', label: 'Videos' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition ${
              filter === tab.id
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] border-transparent text-white'
                : 'bg-[#161224] border-white/10 text-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-2xl bg-[#141022] border border-purple-500/25 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#211A38] border border-purple-400/30 flex items-center justify-center text-purple-300 mx-auto">
            <FolderOpen size={22} />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-white">No saved files yet</h2>
            <p className="text-xs text-gray-400 leading-relaxed">
              Generate a Studio Song, 4-Track/6-Track Remix, or Film Video and it will appear here for instant playback and download.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onGoCreate('studio')}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold"
            >
              Open Studio
            </button>
            <button
              type="button"
              onClick={() => onGoCreate('film')}
              className="h-10 px-4 rounded-xl bg-[#1E1930] border border-white/10 text-gray-200 text-xs font-semibold"
            >
              Open Film
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((project) => {
            const Icon =
              project.category === 'film' ? Film : project.category === 'remix' ? Sliders : Music;
            const isPreviewOpen = playingId === project.id;

            return (
              <div
                key={project.id}
                className="rounded-2xl bg-[#141022] border border-purple-500/25 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#211A38] border border-purple-400/30 flex items-center justify-center text-purple-300 shrink-0">
                      <Icon size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{project.title}</h3>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{project.subtitle}</p>
                      <span className="text-[11px] font-mono text-purple-300/80 block mt-0.5">
                        {project.createdAt}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(project.id)}
                    aria-label={`Delete ${project.title}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-rose-300 hover:bg-rose-950/40 shrink-0"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {isPreviewOpen && (
                  <div className="rounded-xl bg-[#0D0B14] border border-white/10 p-2.5 space-y-2">
                    {project.mediaKind === 'audio' && project.mediaUrl && (
                      <audio controls autoPlay src={project.mediaUrl} className="w-full h-9" />
                    )}
                    {project.mediaKind === 'video' && (project.videoClips?.length || project.mediaUrl) && (() => {
                      const clips = project.videoClips?.length ? project.videoClips : [project.mediaUrl!];
                      const activeIdx = Math.min(clipIndexById[project.id] ?? 0, clips.length - 1);
                      return (
                        <>
                          <video
                            key={clips[activeIdx]}
                            controls
                            autoPlay
                            playsInline
                            src={clips[activeIdx]}
                            onEnded={() => {
                              if (activeIdx < clips.length - 1) {
                                setClipIndexById((prev) => ({ ...prev, [project.id]: activeIdx + 1 }));
                              }
                            }}
                            className="w-full aspect-video rounded-lg bg-black object-cover"
                          />
                          {clips.length > 1 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                              {clips.map((_, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() =>
                                    setClipIndexById((prev) => ({ ...prev, [project.id]: idx }))
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                    idx === activeIdx
                                      ? 'bg-purple-600/40 border-fuchsia-400 text-white'
                                      : 'bg-[#191529] border-white/10 text-gray-300'
                                  }`}
                                >
                                  Scene {idx + 1}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      );
                    })()}
                    {project.mediaKind === 'script' && project.scriptText && (
                      <p className="text-xs text-gray-200 whitespace-pre-wrap">{project.scriptText}</p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPlayingId((prev) => (prev === project.id ? null : project.id))}
                    className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Play size={13} className="fill-white" />
                    <span>{isPreviewOpen ? 'Close' : 'Play'}</span>
                  </button>

                  {(project.mediaUrl || project.scriptText) && (
                    <button
                      type="button"
                      onClick={() => handleDownload(project)}
                      disabled={downloadingId === project.id}
                      className="h-9 px-3.5 rounded-xl bg-[#1E1930] border border-white/10 text-xs font-semibold text-gray-100 inline-flex items-center gap-1.5"
                    >
                      <Download size={13} className="text-purple-300" />
                      <span>{downloadingId === project.id ? 'Saving...' : 'Download'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="h-9 px-3 rounded-xl bg-[#1E1930] border border-white/10 text-xs font-medium text-purple-200 ml-auto"
                  >
                    Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
