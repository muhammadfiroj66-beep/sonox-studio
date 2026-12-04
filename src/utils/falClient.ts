const FAL_KEY_STORAGE = 'sonox_fal_api_key';

export function getFalApiKey(): string {
  return (localStorage.getItem(FAL_KEY_STORAGE) || '').trim();
}

export function setFalApiKey(key: string): void {
  localStorage.setItem(FAL_KEY_STORAGE, key.trim());
}

export function hasFalApiKey(): boolean {
  return getFalApiKey().length > 5;
}

function getAllSavedApiKeys(raw?: string): string[] {
  const source = (raw || getFalApiKey()).trim();
  if (!source) return [];
  return source
    .split(/[\n,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 5);
}

export type VisualStyleMode = 'Cinematic' | 'Ultra Realistic' | '3D Cartoon' | '2D Anime';

export function detectVisualStyle(text: string): VisualStyleMode {
  const t = text.toLowerCase();
  if (t.includes('3d') || t.includes('pixar') || t.includes('animation')) return '3D Cartoon';
  if (t.includes('cartoon') || t.includes('anime') || t.includes('2d')) return '2D Anime';
  if (t.includes('realistic') || t.includes('real') || t.includes('रियलिस्टिक')) return 'Ultra Realistic';
  return 'Cinematic';
}

export function getVisualStylePromptBoost(style: VisualStyleMode): string {
  switch (style) {
    case '3D Cartoon':
      return '3D animated Pixar/Disney movie style, vibrant studio lighting, expressive character animation';
    case '2D Anime':
      return '2D anime cartoon illustration style, clean lineart, dynamic cel-shaded motion';
    case 'Ultra Realistic':
      return 'Ultra realistic 8K live-action footage, natural skin texture, authentic camera movement';
    default:
      return 'Blockbuster cinematic film look, dramatic rim lighting, smooth anamorphic camera motion';
  }
}

export async function downloadMediaAsset(url: string, filename: string): Promise<void> {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(url, '_blank');
  }
}

function extractVideoOrMediaUrl(obj: any): string | null {
  if (!obj) return null;
  if (typeof obj === 'string' && obj.startsWith('http')) return obj;
  if (Array.isArray(obj?.output) && typeof obj.output[0] === 'string') return obj.output[0];
  return (
    obj?.video?.url ||
    obj?.data?.video?.url ||
    obj?.output?.video?.url ||
    (typeof obj?.output === 'string' && obj.output.startsWith('http') ? obj.output : null) ||
    obj?.assets?.video ||
    obj?.audio?.url ||
    obj?.data?.audio?.url ||
    obj?.audio_file?.url ||
    obj?.data?.audio_file?.url ||
    obj?.image?.url ||
    obj?.images?.[0]?.url ||
    obj?.url ||
    null
  );
}

async function uploadDataUriToFal(dataUri: string, apiKey: string): Promise<string> {
  if (!dataUri.startsWith('data:')) return dataUri;
  try {
    const [meta, base64] = dataUri.split(',');
    const mimeMatch = meta.match(/data:(.*?);base64/);
    const contentType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const ext = contentType.split('/')[1] || 'jpg';

    const uploadInitUrl = ['https://', 'rest.alpha.fal.ai', '/storage/upload/initiate?storage_type=fal-cdn-v3'].join('');
    const initRes = await fetch(uploadInitUrl, {
      method: 'POST',
      headers: {
        Authorization: `Key ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        file_name: `sonox_${Date.now()}.${ext}`,
        content_type: contentType,
      }),
    });

    if (!initRes.ok) return dataUri;
    const { upload_url, file_url } = await initRes.json();
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const putRes = await fetch(upload_url, {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: bytes,
    });

    return putRes.ok && file_url ? file_url : dataUri;
  } catch {
    return dataUri;
  }
}

async function runRunwayVideo(apiKey: string, input: Record<string, any>, onStatus?: (s: string) => void) {
  onStatus?.('Connecting to Runway AI...');
  const img = input.image_url || input.start_image_url;
  const baseApi = ['https://', 'runwayml.com', '/v1'].join('');
  const endpoint = img ? `${baseApi}/image_to_video` : `${baseApi}/text_to_video`;
  const body: Record<string, any> = {
    model: 'gen3a_turbo',
    promptText: input.prompt || 'Cinematic scene',
    duration: 5,
  };
  if (img) body.promptImage = img;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Runway-Version': '2024-11-06',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Runway (${res.status}): ${errText.slice(0, 140)}`);
  }

  const task = await res.json();
  const taskId = task?.id;
  if (!taskId) throw new Error('Runway task ID not returned.');

  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const pollRes = await fetch(`${baseApi}/tasks/${taskId}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Runway-Version': '2024-11-06',
      },
    });
    const st = await pollRes.json();
    if (st?.status) onStatus?.(`Runway: ${st.status}`);
    if (st?.status === 'SUCCEEDED') {
      const url = extractVideoOrMediaUrl(st);
      if (url) return { video: { url }, audio: { url } };
    }
    if (st?.status === 'FAILED') {
      throw new Error(st?.failure || 'Runway generation failed.');
    }
  }
  throw new Error('Runway generation timed out.');
}

async function runReplicateMedia(apiKey: string, input: Record<string, any>, onStatus?: (s: string) => void) {
  onStatus?.('Connecting to Replicate AI...');
  const repUrl = ['https://', 'replicate.com', '/v1/models/minimax/video-01/predictions'].join('');
  const res = await fetch(repUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: {
        prompt: input.prompt || 'Cinematic scene',
        ...(input.image_url || input.start_image_url
          ? { first_frame_image: input.image_url || input.start_image_url }
          : {}),
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Replicate (${res.status}): ${errText.slice(0, 140)}`);
  }

  const pred = await res.json();
  const getUrl = pred?.urls?.get;
  if (!getUrl) throw new Error('Replicate polling URL missing.');

  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const pollRes = await fetch(getUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const st = await pollRes.json();
    if (st?.status) onStatus?.(`Replicate: ${st.status}`);
    if (st?.status === 'succeeded') {
      const url = extractVideoOrMediaUrl(st);
      if (url) return { video: { url }, audio: { url } };
    }
    if (st?.status === 'failed' || st?.status === 'canceled') {
      throw new Error(st?.error || 'Replicate generation failed.');
    }
  }
  throw new Error('Replicate generation timed out.');
}

async function runLumaVideo(apiKey: string, input: Record<string, any>, onStatus?: (s: string) => void) {
  onStatus?.('Connecting to Luma Dream Machine...');
  const lumaBase = ['https://', 'api.lumalabs.ai', '/dream-machine/v1/generations'].join('');
  const img = input.image_url || input.start_image_url;
  const body: Record<string, any> = {
    prompt: input.prompt || 'Cinematic scene',
  };
  if (img && img.startsWith('http')) {
    body.keyframes = { frame0: { type: 'image', url: img } };
  }

  const res = await fetch(lumaBase, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Luma (${res.status}): ${errText.slice(0, 140)}`);
  }

  const gen = await res.json();
  const genId = gen?.id;
  if (!genId) throw new Error('Luma generation ID missing.');

  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const pollRes = await fetch(`${lumaBase}/${genId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const st = await pollRes.json();
    if (st?.state) onStatus?.(`Luma: ${st.state}`);
    if (st?.state === 'completed') {
      const url = extractVideoOrMediaUrl(st);
      if (url) return { video: { url }, audio: { url } };
    }
    if (st?.state === 'failed') {
      throw new Error(st?.failure_reason || 'Luma generation failed.');
    }
  }
  throw new Error('Luma generation timed out.');
}

async function runSingleProviderKey(
  apiKey: string,
  endpoint: string,
  input: Record<string, any>,
  onStatus?: (status: string) => void
): Promise<Record<string, any>> {
  if (apiKey.startsWith('key_')) {
    return await runRunwayVideo(apiKey, input, onStatus);
  }
  if (apiKey.startsWith('r8_')) {
    return await runReplicateMedia(apiKey, input, onStatus);
  }
  if (apiKey.startsWith('luma-')) {
    return await runLumaVideo(apiKey, input, onStatus);
  }

  // fal.ai (default)
  const cleanInput: Record<string, any> = { ...input };
  for (const key of ['start_image_url', 'image_url', 'audio_url']) {
    if (typeof cleanInput[key] === 'string' && cleanInput[key].startsWith('data:')) {
      onStatus?.('Uploading media to fal.ai...');
      cleanInput[key] = await uploadDataUriToFal(cleanInput[key], apiKey);
    }
  }

  if (endpoint.includes('kling') && cleanInput.start_image_url && !cleanInput.image_url) {
    cleanInput.image_url = cleanInput.start_image_url;
  }
  if (!endpoint.includes('kling') && cleanInput.start_image_url && !cleanInput.image_url) {
    cleanInput.image_url = cleanInput.start_image_url;
    delete cleanInput.start_image_url;
  }

  onStatus?.('Submitting to fal.ai queue...');
  const falQueueUrl = ['https://', 'queue.fal.run', '/', endpoint].join('');
  const queueRes = await fetch(falQueueUrl, {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(cleanInput),
  });

  if (!queueRes.ok) {
    const errText = await queueRes.text();
    throw new Error(`fal.ai (${queueRes.status}): ${errText.slice(0, 140)}`);
  }

  const queueData = await queueRes.json();
  const immediateUrl = extractVideoOrMediaUrl(queueData);
  if (immediateUrl) {
    return {
      ...queueData,
      video: queueData.video || { url: immediateUrl },
      audio: queueData.audio || { url: immediateUrl },
    };
  }

  const statusUrl = queueData?.status_url;
  const responseUrl = queueData?.response_url;
  if (!statusUrl || !responseUrl) {
    return queueData;
  }

  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const stRes = await fetch(statusUrl, {
      headers: { Authorization: `Key ${apiKey}` },
    });
    const st = await stRes.json();
    if (st?.status) {
      onStatus?.(st.status);
    }
    if (st?.status === 'COMPLETED') {
      const finalRes = await fetch(responseUrl, {
        headers: { Authorization: `Key ${apiKey}` },
      });
      const finalData = await finalRes.json();
      const extracted = extractVideoOrMediaUrl(finalData);
      return {
        ...finalData,
        video: finalData?.video || (extracted ? { url: extracted } : undefined),
        audio: finalData?.audio || (extracted ? { url: extracted } : undefined),
      };
    }
    if (st?.status === 'FAILED') {
      throw new Error(st?.error || 'fal.ai generation failed.');
    }
  }

  throw new Error('Generation timed out. Please try again.');
}

export async function runFalGeneration(params: {
  endpoint: string;
  falKey?: string;
  input: Record<string, any>;
  onStatus?: (status: string) => void;
}): Promise<Record<string, any>> {
  const keys = getAllSavedApiKeys(params.falKey);
  if (keys.length === 0) {
    throw new Error('Please paste and save your AI API Keys (fal.ai, Runway, Replicate, Luma) in Settings first.');
  }

  let lastError = 'Generation failed across saved API keys.';
  for (let i = 0; i < keys.length; i++) {
    try {
      if (keys.length > 1) {
        params.onStatus?.(`Using API Key ${i + 1} of ${keys.length}...`);
      }
      return await runSingleProviderKey(keys[i], params.endpoint, params.input, params.onStatus);
    } catch (err: any) {
      lastError = err?.message || lastError;
    }
  }

  throw new Error(lastError);
}
export const getSavedFalKey = getFalApiKey;
export const saveFalKey = setFalApiKey;

