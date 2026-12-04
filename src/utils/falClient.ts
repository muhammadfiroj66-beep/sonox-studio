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

function extractMediaUrl(obj: any): string | null {
  if (!obj) return null;
  if (typeof obj === 'string' && obj.startsWith('http')) return obj;
  return (
    obj?.video?.url ||
    obj?.data?.video?.url ||
    obj?.output?.video?.url ||
    obj?.audio?.url ||
    obj?.data?.audio?.url ||
    obj?.audio_file?.url ||
    obj?.data?.audio_file?.url ||
    obj?.output?.audio?.url ||
    obj?.image?.url ||
    obj?.images?.[0]?.url ||
    obj?.data?.images?.[0]?.url ||
    obj?.url ||
    null
  );
}

async function uploadDataUriToFal(dataUri: string, apiKey: string): Promise<string> {
  if (!dataUri.startsWith('data:')) return dataUri;
  const [meta, base64] = dataUri.split(',');
  const mimeMatch = meta.match(/data:(.*?);base64/);
  const contentType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const ext = contentType.split('/')[1] || 'jpg';

  const initRes = await fetch('https://fal.ai', {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      file_name: `sonox_actor_${Date.now()}.${ext}`,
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
}

async function callFalQueue(modelId: string, input: Record<string, any>): Promise<any> {
  const apiKey = getFalApiKey();
  if (!apiKey) {
    throw new Error('Please save your fal.ai API Key in Settings first.');
  }

  const queueRes = await fetch(`https://fal.run{modelId}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  });

  if (!queueRes.ok) {
    const errText = await queueRes.text();
    throw new Error(`fal.ai (${queueRes.status}): ${errText.slice(0, 120)}`);
  }

  const queueData = await queueRes.json();
  const directUrl = extractMediaUrl(queueData);
  if (directUrl) return queueData;

  const statusUrl = queueData?.status_url;
  const responseUrl = queueData?.response_url;
  if (!statusUrl || !responseUrl) return queueData;

  for (let i = 0; i < 80; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const stRes = await fetch(statusUrl, {
      headers: { Authorization: `Key ${apiKey}` },
    });
    const st = await stRes.json();
    if (st?.status === 'COMPLETED') {
      const finalRes = await fetch(responseUrl, {
        headers: { Authorization: `Key ${apiKey}` },
      });
      return await finalRes.json();
    }
    if (st?.status === 'FAILED') {
      throw new Error(st?.error || 'fal.ai generation failed.');
    }
  }

  throw new Error('Generation timed out. Please try again.');
}

export async function generateFalVideo(params: {
  prompt: string;
  imageUrl?: string;
  duration?: string;
}): Promise<string> {
  const apiKey = getFalApiKey();
  let finalImageUrl = params.imageUrl;
  if (finalImageUrl && finalImageUrl.startsWith('data:')) {
    finalImageUrl = await uploadDataUriToFal(finalImageUrl, apiKey);
  }

  const hasImage = Boolean(finalImageUrl && (finalImageUrl.startsWith('http') || finalImageUrl.startsWith('data:')));

  const attempts: Array<{ model: string; body: Record<string, any> }> = hasImage
    ? [
        {
          model: 'fal-ai/kling-video/v1.6/standard/image-to-video',
          body: {
            prompt: params.prompt,
            image_url: finalImageUrl,
            duration: '5',
          },
        },
        {
          model: 'fal-ai/minimax/video-01/image-to-video',
          body: {
            prompt: params.prompt,
            image_url: finalImageUrl,
          },
        },
        {
          model: 'fal-ai/ltx-video/image-to-video',
          body: {
            prompt: params.prompt,
            image_url: finalImageUrl,
          },
        },
      ]
    : [
        {
          model: 'fal-ai/ltx-video',
          body: { prompt: params.prompt },
        },
      ];

  let lastError = 'No video URL returned.';
  for (const attempt of attempts) {
    try {
      const result = await callFalQueue(attempt.model, attempt.body);
      const url = extractMediaUrl(result);
      if (url) return url;
    } catch (err: any) {
      lastError = err?.message || lastError;
    }
  }

  throw new Error(lastError);
}

export async function generateFalMusic(params: {
  prompt: string;
  audioUrl?: string;
  duration?: number;
}): Promise<string> {
  const attempts: Array<{ model: string; body: Record<string, any> }> = [
    {
      model: 'fal-ai/stable-audio',
      body: {
        prompt: params.prompt,
        seconds_total: Math.min(Math.max(params.duration || 30, 10), 47),
      },
    },
    {
      model: 'fal-ai/ace-step',
      body: {
        tags: params.prompt,
        duration: Math.min(Math.max(params.duration || 30, 10), 120),
      },
    },
  ];

  let lastError = 'No audio URL returned.';
  for (const attempt of attempts) {
    try {
      const result = await callFalQueue(attempt.model, attempt.body);
      const url = extractMediaUrl(result);
      if (url) return url;
    } catch (err: any) {
      lastError = err?.message || lastError;
    }
  }

  throw new Error(lastError);
}

export async function generateFalDirectorReply(userMessage: string): Promise<string> {
  try {
    const result = await callFalQueue('fal-ai/any-llm', {
      model: 'google/gemini-flash-1.5',
      prompt: userMessage,
      system_prompt:
        'You are SONOX AI Studio Director. Reply warmly in the exact same language (Hindi, Hinglish, or English) confirming the music/video plan and telling the user which studio button to click.',
    });
    return (
      result?.output ||
      result?.data?.output ||
      result?.text ||
      'Aapka plan ready hai! Neeche diye gaye Studio button par click karke apna gaana aur video generate karein.'
    );
  } catch {
    return 'Aapka plan ready hai! Neeche diye gaye Studio button par click karke apna gaana aur video generate karein.';
  }
}
