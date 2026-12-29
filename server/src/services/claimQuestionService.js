import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';

const FALLBACK_QUESTION =
  'Describe one specific private identifying detail about this item (such as a mark, sticker, accessory, or damage) that is not visible in the public listing.';

const QUESTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    question: {
      type: Type.STRING,
      description:
        'A single clear question asking about the private identifying detail without revealing the answer.',
    },
  },
  required: ['question'],
};

const questionZodSchema = z.object({
  question: z.string().trim().min(10).max(280),
});

let geminiClient = null;

const getGeminiClient = () => {
  if (!env.gemini.apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: env.gemini.apiKey });
  }
  return geminiClient;
};

const withTimeout = (promise, timeoutMs) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Gemini question generation timed out.'));
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const SYSTEM_INSTRUCTION = [
  'You generate ONE ownership verification question for a lost-and-found claim.',
  'Use the provided private identifying detail ONLY to craft a question that tests whether the claimant genuinely knows that detail.',
  'STRICT SECURITY RULES:',
  '- NEVER reveal, quote, paraphrase, or hint at the actual answer inside the question.',
  '- NEVER include specific colors, brands, names, numbers, stickers, ribbons, or key words from the secret answer.',
  '- Ask specifically about the location/position/characteristic that only the true owner would know (e.g., "What distinctive item was attached to the left handle?" instead of "What color ribbon was on the left handle?").',
  '- Do NOT ask generic questions answerable from a public photo.',
  '- Return ONLY a valid JSON object: { "question": "..." }.',
].join(' ');

const containsDirectLeak = (question, secret) => {
  const qLower = question.toLowerCase();
  const sLower = secret.trim().toLowerCase();
  if (sLower.length >= 4 && qLower.includes(sLower)) {
    return true;
  }
  return false;
};

/**
 * Generate a safe ownership verification question from a decrypted private detail.
 * Never logs the private detail. Falls back safely if Gemini fails or leaks.
 */
export const generateVerificationQuestion = async ({ privateDetail }) => {
  if (typeof privateDetail !== 'string' || !privateDetail.trim()) {
    return FALLBACK_QUESTION;
  }

  try {
    const client = getGeminiClient();
    const requestPromise = client.models.generateContent({
      model: env.gemini.textModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Private detail (DO NOT reveal or quote any part of the answer in your question):\n${privateDetail.trim()}`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: QUESTION_SCHEMA,
      },
    });

    const response = await withTimeout(requestPromise, env.gemini.textTimeoutMs);
    const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
    if (!rawText || rawText === 'null') {
      return FALLBACK_QUESTION;
    }

    const unfenced = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    const parsedJson = JSON.parse(unfenced);
    const parsed = questionZodSchema.safeParse(parsedJson);

    if (!parsed.success) {
      return FALLBACK_QUESTION;
    }

    const question = parsed.data.question;
    if (containsDirectLeak(question, privateDetail)) {
      console.warn('[ClaimQuestion] Rejected generated question due to potential secret leak.');
      return FALLBACK_QUESTION;
    }

    return question;
  } catch (error) {
    console.warn(
      '[ClaimQuestion] Using safe fallback question:',
      error.message,
    );
    return FALLBACK_QUESTION;
  }
};
