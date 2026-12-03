import { VisualStyle } from '../types';

export const FAL_KEY_STORAGE_KEY = 'sonox_fal_api_key';

export type FalEndpoint =
  | 'fal-ai/ace-step'
  | 'fal-ai/ace-step/audio-to-audio'
  | 'fal-ai/stable-audio-25/text-to-audio'
  | 'fal-ai/minimax/video-01'
  | 'fal-ai/minimax/video-01/image-to-video'
  | 'fal-ai/kling-video/v3/pro/text-to-video'
  | 'fal-ai/kling-video/v3/pro/image-to-video'
  | 'fal-ai/ltx-video';

export function detectVisualStyle(text: string): VisualStyle {
  const lower = text.toLowerCase();
  if (
    lower.includes('3d') ||
    lower.includes('pixar') ||
    lower.includes('cgi') ||
    lower.includes('blender') ||
    lower.includes('3d animation')
  ) {
    return '3D Animation';
  }
  if (
    lower.includes('cartoon') ||
    lower.includes('2d') ||
    lower.includes('anime') ||
    lower.includes('comic') ||
    lower.includes('illustrated')
  ) {
    return '2D Cartoon';
  }
  if (
    lower.includes('ultra realistic') ||
    lower.includes('photorealistic') ||
    lower.includes('realistic') ||
    lower.includes('real life') ||
    lower.includes('live action') ||
    lower.includes('dslr')
  ) {
    return 'Ultra Realistic';
  }
  return 'Cinematic Movie';
}

export function getVisualStylePromptBoost(style: VisualStyle): string {
  switch (style) {
    case '3D Animation':
      return 'Stylized 3D CGI feature animation, Pixar-grade expressive character facial rigging, rich subsurface scattering, volumetric studio rim light, smooth fluid motion';
    case '2D Cartoon':
      return 'Vibrant hand-drawn 2D animated film style, expressive cel-shaded linework, dynamic color palette, smooth traditional frame motion';
    case 'Ultra Realistic':
      return 'Ultra realistic live-action 8K photography look, natural skin texture, shallow depth of field, authentic natural lighting, documentary realism';
    case 'Cinematic Movie':
    default:
      return 'Cinematic 35mm film production, anamorphic lens bokeh, dramatic chiaroscuro lighting, rich color grading, steady cinema camera motion';
  }
}

export function getSavedFalKey(): string {
  try {
    return localStorage.getItem(FAL_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveFalKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(FAL_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(FAL_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function runFalGeneration<T = Record<string, unknown>>(params: {
  endpoint: FalEndpoint;
  input: Record<string, unknown>;
  falKey: string;
  onStatus?: (status: string) => void;
}): Promise<T> {
  const { endpoint, input, falKey, onStatus } = params;
  const trimmedKey = falKey.trim();
  if (!trimmedKey) {
    throw new Error('fal.ai API key is required. Tap the Settings gear icon to save your key.');
  }

  onStatus?.('Submitting to fal.ai...');

  const submitRes = await fetch('/api/fal/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-fal-key': trimmedKey,
    },
    body: JSON.stringify({ endpoint, input }),
  });

  const submitData = (await submitRes.json().catch(() => ({}))) as {
    request_id?: string;
    status?: string;
    error?: string;
  };

  if (!submitRes.ok) {
    throw new Error(submitData.error || `Submission failed (${submitRes.status})`);
  }

  const requestId = submitData.request_id;
  if (!requestId) {
    return submitData as unknown as T;
  }

  const maxPolls = 180;
  for (let attempt = 0; attempt < maxPolls; attempt++) {
    await new Promise((r) => setTimeout(r, 2000));

    const pollRes = await fetch(
      `/api/fal/status?endpoint=${encodeURIComponent(endpoint)}&requestId=${encodeURIComponent(requestId)}`,
      {
        headers: {
          'x-fal-key': trimmedKey,
        },
      }
    );

    const pollData = (await pollRes.json().catch(() => ({}))) as {
      status?: string;
      data?: T;
      error?: string;
      queue_position?: number;
    };

    if (!pollRes.ok) {
      throw new Error(pollData.error || `Status check failed (${pollRes.status})`);
    }

    if (pollData.status === 'COMPLETED' && pollData.data) {
      onStatus?.('Completed');
      return pollData.data;
    }

    if (pollData.status === 'IN_QUEUE') {
      const pos = typeof pollData.queue_position === 'number' ? ` (#${pollData.queue_position + 1})` : '';
      onStatus?.(`In Queue${pos}...`);
    } else if (pollData.status === 'IN_PROGRESS') {
      onStatus?.('Generating on fal.ai...');
    }
  }

  throw new Error('Generation timed out while waiting for fal.ai.');
}

export async function downloadMediaAsset(url: string, filename: string): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Direct fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}
