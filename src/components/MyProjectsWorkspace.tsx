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

interface MyProjectsWorkspaceProps {
  projects: SavedProject[];
  onDeleteProject: (id: string) => void;
  onOpenInStudio: (project: SavedProject) => void;
  onGoCreate: (target: 'studio' | 'film') => void;
}

type ProjectFilter = 'all' | 'song' | 'remix' | 'film';

export const MyProjectsWorkspace: React.FC<MyProjectsWorkspaceProps> = ({
  projects,
  onDeleteProject,
  onOpenInStudio,
  onGoCreate,
}) => {
  const [filter, setFilter] = useState<ProjectFilter>('all');
  const [activePreviewId, setActivePreviewId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const filtered =
    filter === 'all' ? projects : projects.filter((p) => p.category === filter);

  const handleDownload = async (project: SavedProject) => {
    setDownloadingId(project.id);
    try {
      const safeName = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'sonox_project';
      if (project.mediaUrl) {
        const ext = project.mediaKind === 'video' ? 'mp4' : project.mediaUrl.includes('.wav') ? 'wav' : 'mp3';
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
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F4F6]">
            My Projects
          </h1>
          <p className="text-xs sm:text-sm text-[#9E9EA8]">
            Play, inspect, and download all your saved studio songs, vocal remixes, and film scenes.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'song', label: 'Songs' },
              { id: 'remix', label: 'Vocal Mixes' },
              { id: 'film', label: 'Film Scenes' },
            ] as { id: ProjectFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-[#E5A93C] text-[#0B0B0E] font-semibold'
                  : 'text-[#9E9EA8] hover:text-[#F4F4F6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#141418] border border-white/[0.08] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#1C1C22] border border-white/[0.08] flex items-center justify-center text-[#E5A93C] mx-auto">
            <FolderOpen size={22} />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">
              No saved projects here yet
            </h2>
            <p className="text-xs sm:text-sm text-[#9E9EA8] leading-relaxed">
              Generate a Studio Song, export a 4-Track/6-Track Remix, or render a Film Scene and it will automatically appear here for playback and download.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onGoCreate('studio')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Open Audio Studio
            </button>
            <button
              type="button"
              onClick={() => onGoCreate('film')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-semibold text-[#F4F4F6] transition-colors whitespace-nowrap"
            >
              Open Film Director
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((project) => {
            const isPreviewing = activePreviewId === project.id;
            const CategoryIcon =
              project.category === 'film'
                ? Film
                : project.category === 'remix'
                  ? Sliders
                  : Music;

            return (
              <div
                key={project.id}
                className="rounded-2xl bg-[#141418] border border-white/[0.08] p-5 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#1C1C22] border border-white/[0.08] flex items-center justify-center text-[#E5A93C] shrink-0">
                        <CategoryIcon size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-[#8E8E98]">
                          <span>
                            {project.category === 'song'
                              ? 'Studio Song'
                              : project.category === 'remix'
                                ? 'Vocal Mix'
                                : 'Film Scene'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{project.createdAt}</span>
                          {project.bpm && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{project.bpm} BPM</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F4F4F6] truncate mt-0.5">
                          {project.title}
                        </h3>
                        <p className="text-xs text-[#9E9EA8] line-clamp-2 mt-1 leading-relaxed">
                          {project.subtitle}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteProject(project.id)}
                      aria-label={`Delete ${project.title}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8E8E98] hover:text-rose-300 hover:bg-rose-950/40 transition-colors shrink-0"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  {/* Inline Media Player when Previewing */}
                  {isPreviewing && (
                    <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-3 space-y-2">
                      {project.mediaKind === 'audio' && project.mediaUrl && (
                        <audio
                          controls
                          autoPlay
                          src={project.mediaUrl}
                          className="w-full h-10"
                        />
                      )}
                      {project.mediaKind === 'video' && project.mediaUrl && (
                        <video
                          controls
                          autoPlay
                          playsInline
                          src={project.mediaUrl}
                          className="w-full aspect-video rounded-lg bg-black object-cover"
                        />
                      )}
                      {project.mediaKind === 'script' && project.scriptText && (
                        <pre className="text-xs text-[#D4D4DC] whitespace-pre-wrap font-sans max-h-48 overflow-y-auto leading-relaxed">
                          {project.scriptText}
                        </pre>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() =>
                      setActivePreviewId((prev) => (prev === project.id ? null : project.id))
                    }
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E5A93C] hover:bg-[#EEB64D] text-[#0B0B0E] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Play size={14} />
                    <span>{isPreviewing ? 'Hide Player' : project.mediaKind === 'script' ? 'View Script' : 'Play'}</span>
                  </button>

                  {(project.mediaUrl || project.scriptText) && (
                    <button
                      type="button"
                      onClick={() => handleDownload(project)}
                      disabled={downloadingId === project.id}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download size={14} className="text-[#E5A93C]" />
                      <span>{downloadingId === project.id ? 'Downloading...' : 'Download'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenInStudio(project)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/[0.08] text-xs font-medium text-[#C8C8D2] transition-colors whitespace-nowrap shrink-0 ml-auto"
                  >
                    <span>Open in Desk</span>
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
