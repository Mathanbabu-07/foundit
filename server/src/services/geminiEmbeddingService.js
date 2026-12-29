import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

const MAX_RETRIES = 2;
const RETRY_BASE_DELAY_MS = 1000;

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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withTimeout = (promise, timeoutMs, message) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(message);
      error.code = 'EMBEDDING_TIMEOUT';
      reject(error);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

const isRetryableError = (error) => {
  const status = error?.status ?? error?.code;
  const msg = String(error?.message || '').toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    msg.includes('rate limit') ||
    msg.includes('resource_exhausted') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded')
  );
};

/**
 * Generate a numerical semantic embedding vector for standardized item text
 * using Google's @google/genai SDK and the configured embedding model.
 */
export const generateEmbedding = async (text) => {
  const cleanedText = typeof text === 'string' ? text.trim() : '';
  if (!cleanedText) {
    throw new Error('Cannot generate embedding for empty item text.');
  }

  const client = getGeminiClient();
  const model = env.gemini.embeddingModel;
  const dimensions = env.gemini.embeddingDimensions;

  let lastError;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const requestPromise = client.models.embedContent({
        model,
        contents: cleanedText,
        config: {
          outputDimensionality: dimensions,
        },
      });

      const response = await withTimeout(
        requestPromise,
        env.gemini.embeddingTimeoutMs,
        'Gemini embedding request timed out.',
      );

      const values = response?.embeddings?.[0]?.values;
      if (
        !Array.isArray(values) ||
        values.length === 0 ||
        !values.every((v) => typeof v === 'number' && Number.isFinite(v))
      ) {
        throw new Error('Gemini returned an invalid or empty embedding vector.');
      }

      if (values.length !== dimensions) {
        throw new Error(
          `Unexpected embedding dimensionality: expected ${dimensions}, received ${values.length}.`,
        );
      }

      return {
        embedding: values,
        model,
        dimensions: values.length,
      };
    } catch (error) {
      lastError = error;
      if (attempt < MAX_RETRIES && isRetryableError(error)) {
        const delay = RETRY_BASE_DELAY_MS * 2 ** attempt;
        console.warn(
          `[GeminiEmbedding] Transient error (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${delay}ms.`,
        );
        await sleep(delay);
        continue;
      }
      throw error;
    }
  }

  throw lastError;
};
