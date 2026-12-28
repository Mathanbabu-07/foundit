import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const UNKNOWN_BRAND_VALUES = new Set([
  '',
  'null',
  'none',
  'n/a',
  'na',
  'unknown',
  'unbranded',
  'not visible',
  'not identifiable',
]);

const VISION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    itemType: {
      type: Type.STRING,
      description: 'Short name of the main visible object (e.g., running shoe, backpack, smartphone).',
    },
    category: {
      type: Type.STRING,
      description:
        'Best matching category (e.g., Electronics, Bags & Wallets, Keys, ID & Documents, Clothing, Footwear, Accessories, Books & Notes, Water Bottles, Other).',
    },
    color: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Visible dominant colors of the main item.',
    },
    brand: {
      type: Type.STRING,
      nullable: true,
      description: 'Brand name only if clearly legible in the image; otherwise null.',
    },
    specialMarks: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Clearly visible scratches, stickers, patterns, damage, or attachments. Empty array if none are clearly visible.',
    },
    description: {
      type: Type.STRING,
      description:
        'Concise, objective 1-2 sentence visual description of the main item without inventing details or including personal data.',
    },
  },
  required: [
    'itemType',
    'category',
    'color',
    'brand',
    'specialMarks',
    'description',
  ],
};

const aiAttributesSchema = z.object({
  itemType: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(80),
  color: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  brand: z.string().trim().max(80).nullable().default(null),
  specialMarks: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  description: z.string().trim().min(1).max(600),
});

const SYSTEM_INSTRUCTION = [
  'You are an objective visual cataloging assistant for a lost-and-found platform.',
  'Analyze only the main visible physical object in the photograph.',
  'Do NOT invent brands, logos, serial numbers, model names, or identifying marks that are not clearly visible.',
  'If the brand cannot be read with high certainty, set "brand" to null.',
  'If no distinctive marks, stickers, wear, or attachments are clearly visible, set "specialMarks" to [].',
  'Do NOT include any personal, private, or sensitive information (faces, names, ID numbers, addresses, phone numbers, card numbers, license plates, or screen messages).',
  'Write a concise, objective visual description (1-2 sentences). Use tentative phrasing if lighting or angle makes a detail unclear.',
  'Return only JSON matching the requested schema.',
].join(' ');

let geminiClient = null;

const getGeminiClient = () => {
  if (!env.gemini.apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }

  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.gemini.apiKey });
  }

  return geminiClient;
};

export const isGeminiConfigured = () => Boolean(env.gemini.apiKey);

const normalizeBrand = (brand) => {
  if (typeof brand !== 'string') return null;
  const trimmed = brand.trim();
  if (UNKNOWN_BRAND_VALUES.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
};

const normalizeStringList = (values) => {
  if (!Array.isArray(values)) return [];
  const seen = new Set();
  const output = [];

  for (const raw of values) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      output.push(cleaned);
    }
  }

  return output;
};

const parseJsonResponseText = (rawText) => {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('Gemini returned an empty or missing text response.');
  }

  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  if (!unfenced || unfenced === 'null' || unfenced === 'undefined') {
    throw new Error('Gemini returned a null or empty JSON response.');
  }

  let parsed;
  try {
    parsed = JSON.parse(unfenced);
  } catch (parseErr) {
    console.error('[GeminiVision] JSON parse failed:', parseErr.message);
    throw new Error('Gemini returned malformed JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini response must be a valid JSON object.');
  }

  return parsed;
};

const withTimeout = (promise, timeoutMs, message) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(message);
      error.code = 'AI_TIMEOUT';
      reject(error);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const fetchImageBufferFromUrl = async (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== 'string') {
    throw new Error('Image URL is required for AI analysis.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.gemini.timeoutMs);

  try {
    const response = await fetch(imageUrl, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Failed to retrieve stored image (HTTP ${response.status}).`);
    }

    const contentTypeHeader = response.headers.get('content-type') || '';
    const mimeType = contentTypeHeader.split(';')[0].trim().toLowerCase();

    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new Error(`Unsupported image content type: ${mimeType || 'unknown'}.`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0 || buffer.length > env.uploadMaxBytes) {
      throw new Error('Stored image size is outside supported limits.');
    }

    return { buffer, mimeType };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Analyze an item photograph with Gemini Vision and return validated,
 * normalized structured attributes. Never accepts or forwards private details.
 */
export const analyzeItemImage = async ({ buffer, mimeType, imageUrl }) => {
  const client = getGeminiClient();
  const model = env.gemini.visionModel;

  let imageData = null;
  if (buffer && mimeType) {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new Error(`Unsupported image MIME type for AI analysis: ${mimeType}`);
    }
    imageData = { buffer, mimeType };
  } else if (imageUrl) {
    imageData = await fetchImageBufferFromUrl(imageUrl);
  } else {
    throw new Error('Either image buffer/mimeType or imageUrl must be provided.');
  }

  console.log(
    `[GeminiVision] Starting analysis | model=${model} | imageLoaded=true | mimeType=${imageData.mimeType} | bytes=${imageData.buffer.length}`,
  );

  const requestPromise = client.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: imageData.mimeType,
              data: imageData.buffer.toString('base64'),
            },
          },
          {
            text: 'Identify the main visible object in this lost-and-found photo. Respond ONLY with a valid JSON object containing: itemType (string), category (string), color (string array), brand (string or null), specialMarks (string array), and description (string).',
          },
        ],
      },
    ],
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: VISION_RESPONSE_SCHEMA,
    },
  });

  const response = await withTimeout(
    requestPromise,
    env.gemini.timeoutMs,
    'Gemini Vision analysis timed out.',
  );

  const responseText = typeof response?.text === 'string' ? response.text : '';
  console.log(
    `[GeminiVision] Response received | model=${model} | hasResponse=${Boolean(response)} | responseMimeType=application/json | textLength=${responseText.length}`,
  );

  const rawJson = parseJsonResponseText(responseText);
  const parsed = aiAttributesSchema.safeParse({
    ...rawJson,
    brand: normalizeBrand(rawJson.brand),
    color: normalizeStringList(rawJson.color),
    specialMarks: normalizeStringList(rawJson.specialMarks),
  });

  if (!parsed.success) {
    console.error(
      '[GeminiVision] Schema validation failed:',
      parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    );
    throw new Error(
      `AI response failed schema validation: ${parsed.error.issues[0]?.message || 'invalid structure'}`,
    );
  }

  return {
    attributes: {
      itemType: parsed.data.itemType,
      category: parsed.data.category,
      color: parsed.data.color,
      brand: normalizeBrand(parsed.data.brand),
      specialMarks: parsed.data.specialMarks,
      description: parsed.data.description,
    },
    model,
  };
};
