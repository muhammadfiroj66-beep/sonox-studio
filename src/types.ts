export type WorkspaceTab = 'home' | 'studio' | 'film' | 'agent' | 'projects';

export type TrackMode = '4-Track' | '6-Track';

export type RemixStyle =
  | 'Bollywood DJ Remix'
  | 'Desi Hip-Hop/Rap'
  | 'Tabla & Film'
  | 'Trap'
  | 'Lo-Fi Acoustic'
  | 'Synthwave';

export type ProductionFormat = 'Movie' | 'Trailer' | 'Music Video' | 'Ad Video' | 'AI Story';

export type VideoModelId =
  | 'fal-ai/minimax/video-01'
  | 'fal-ai/kling-video/v3/pro/text-to-video'
  | 'fal-ai/ltx-video';

export type AudioModelId =
  | 'fal-ai/ace-step'
  | 'fal-ai/stable-audio-25/text-to-audio';

export interface MixerTrack {
  id: number;
  name: string;
  role: string;
  value: number;
  muted: boolean;
  solo: boolean;
}

export interface RemixArrangement {
  title: string;
  bpm: number;
  musicalKey: string;
  producerNotes: string;
  trackLevels: number[];
  groovePreset: RemixStyle;
}

export interface SceneShot {
  shotNumber: number;
  framing: string;
  movement: string;
  durationSec: number;
  visualNote: string;
}

export interface DialogueLine {
  character: string;
  line: string;
  emotion: string;
}

export interface SceneBreakdown {
  sceneTitle: string;
  setting: string;
  cameraDirection: string;
  lightingMood: string;
  scoreCue: string;
  dialogueLines: DialogueLine[];
  shots: SceneShot[];
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedTarget?: 'film' | 'studio';
}

export interface StudioNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
}

export interface SavedProject {
  id: string;
  category: 'song' | 'remix' | 'film';
  title: string;
  subtitle: string;
  createdAt: string;
  mediaKind: 'audio' | 'video' | 'script';
  mediaUrl?: string;
  scriptText?: string;
  bpm?: number;
  style?: string;
  format?: ProductionFormat;
}
