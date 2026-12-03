export type MobileScreen = 'home' | 'explore' | 'agent' | 'film' | 'studio' | 'files';

export type TrackMode = '4-Track' | '6-Track';

export type RemixStyle =
  | 'Bollywood DJ Remix'
  | 'Original Studio Master'
  | 'Acoustic Film'
  | 'Desi Hip-Hop/Rap'
  | 'Trap';

export type ProductionFormat = 'Movie' | 'Trailer' | 'Music Video' | 'Ad Video' | 'Social Reel' | 'Kids Lesson' | 'AI Story';

export type VisualStyle = 'Cinematic Movie' | 'Ultra Realistic' | '3D Animation' | '2D Cartoon';

export type AgentModelChoice = 'kling-v3' | 'minimax-v01' | 'ltx-video' | 'ace-step' | 'stable-audio';

export interface MixerTrack {
  id: number;
  name: string;
  role: string;
  value: number;
  color: 'purple' | 'amber' | 'cyan' | 'pink' | 'emerald' | 'indigo';
  muted: boolean;
  solo: boolean;
}

export interface ActorCard {
  id: string;
  label: string;
  photoUrl: string | null;
  dialogue: string;
  actionMode: 'talking' | 'singing' | 'dancing';
}

export interface GeneratedVideoClip {
  sceneIndex: number;
  totalScenes: number;
  actorLabel: string;
  dialogue: string;
  videoUrl: string;
  durationSec: number;
}

export interface AgentDirectorPlan {
  remixStyle: RemixStyle;
  trackMode: TrackMode;
  bpm: number;
  studioInstructions: string;
  sceneTitle: string;
  sceneDesc: string;
  visualStyle: VisualStyle;
  videoFormat: ProductionFormat;
  dialogue: string;
  actorDialogues: string[];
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
  attachmentsLabel?: string;
  plan?: AgentDirectorPlan;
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
  videoClips?: string[];
  thumbnailUrl?: string;
  scriptText?: string;
  bpm?: number;
  style?: string;
  format?: ProductionFormat;
}
