import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { buildItemEmbeddingText } from '../utils/buildItemEmbeddingText.js';
import { cosineSimilarity } from '../utils/cosineSimilarity.js';
import { generateEmbedding } from './geminiEmbeddingService.js';
import { analyzeItemImage } from './geminiVisionService.js';

const COMPARISON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    matchedAttributes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Specific visible or descriptive traits shared between the found item and the claim evidence.',
    },
    differences: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Notable discrepancies between the found item and the claim evidence (e.g., location, color, size).',
    },
    summary: {
      type: Type.STRING,
      description:
        'Concise, neutral 1-2 sentence summary comparing the claim evidence against the public found item listing.',
    },
  },
  required: ['matchedAttributes', 'differences', 'summary'],
};

const comparisonZodSchema = z.object({
  matchedAttributes: z.array(z.string().trim().min(1).max(160)).max(8).default([]),
  differences: z.array(z.string().trim().min(1).max(160)).max(8).default([]),
  summary: z.string().trim().min(1).max(500),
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
    timer = setTimeout(() => reject(new Error('AI claim comparison timed out.')), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const SYSTEM_INSTRUCTION = [
  'You assist a lost-and-found finder in reviewing a claim.',
  'Compare ONLY the public Found item details against the claimant-submitted details.',
  'NEVER claim or conclude that ownership is proven. Be neutral and factual.',
  'Highlight matching visible/descriptive traits and any notable differences (such as color, category, date, or location).',
  'Return ONLY a valid JSON object matching the schema.',
].join(' ');

const roundScore = (value) => Math.round(value * 10000) / 10000;

/**
 * Compare direct claim evidence (and optional uploaded photo) against a Found
 * item's PUBLIC attributes and embedding. Never touches ItemSecret.
 */
export const compareClaimWithFoundItem = async ({
  foundItem,
  claimantEvidence,
  claimantFile = null,
}) => {
  let claimantAiAttributes = null;

  // 1. Optional Vision analysis on the claimant's uploaded photo
  if (claimantFile?.buffer && claimantFile?.mimetype) {
    try {
      const visionResult = await analyzeItemImage({
        buffer: claimantFile.buffer,
        mimeType: claimantFile.mimetype,
      });
      claimantAiAttributes = visionResult.attributes;
    } catch (visionError) {
      console.warn(
        '[ClaimComparison] Claimant photo vision analysis failed:',
        visionError.message,
      );
    }
  }

  // 2. Build standardized text and compute embedding similarity with Found item
  const claimText = buildItemEmbeddingText({
    title: claimantEvidence.claimedItemName,
    category: claimantEvidence.claimedCategory,
    description: [
      claimantEvidence.claimantDescription,
      claimantEvidence.additionalIdentifyingInformation,
    ]
      .filter(Boolean)
      .join(' '),
    aiAttributes: claimantAiAttributes,
  });

  let similarityScore = null;
  let embeddingModelUsed = null;

  if (
    claimText &&
    Array.isArray(foundItem.embedding) &&
    foundItem.embedding.length === env.gemini.embeddingDimensions &&
    foundItem.embeddingModel === env.gemini.embeddingModel
  ) {
    try {
      const embedResult = await generateEmbedding(claimText);
      similarityScore = roundScore(
        cosineSimilarity(embedResult.embedding, foundItem.embedding),
      );
      embeddingModelUsed = embedResult.model;
    } catch (embedError) {
      console.warn(
        '[ClaimComparison] Embedding comparison failed:',
        embedError.message,
      );
    }
  }

  // 3. Generate structured attribute comparison & neutral summary
  const matchedAttributes = [];
  const differences = [];
  let summary = null;
  let status = 'COMPLETED';

  try {
    const client = getGeminiClient();
    const publicFoundContext = {
      title: foundItem.title,
      category: foundItem.category,
      description: foundItem.description,
      location: foundItem.location,
      reportedAt: foundItem.reportedAt
        ? new Date(foundItem.reportedAt).toISOString().slice(0, 10)
        : null,
      aiAttributes: foundItem.aiAttributes
        ? {
            itemType: foundItem.aiAttributes.itemType,
            category: foundItem.aiAttributes.category,
            color: foundItem.aiAttributes.color,
            brand: foundItem.aiAttributes.brand,
            specialMarks: foundItem.aiAttributes.specialMarks,
            description: foundItem.aiAttributes.description,
          }
        : null,
    };

    const claimContext = {
      itemName: claimantEvidence.claimedItemName,
      category: claimantEvidence.claimedCategory,
      description: claimantEvidence.claimantDescription,
      lostLocation: claimantEvidence.lostLocation,
      lostDate: claimantEvidence.lostDate
        ? new Date(claimantEvidence.lostDate).toISOString().slice(0, 10)
        : null,
      additionalInfo: claimantEvidence.additionalIdentifyingInformation || null,
      photoAttributes: claimantAiAttributes,
    };

    const requestPromise = client.models.generateContent({
      model: env.gemini.textModel,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: [
                'Compare this public Found item with the submitted claim evidence.',
                `Found item (public): ${JSON.stringify(publicFoundContext)}`,
                `Claim evidence: ${JSON.stringify(claimContext)}`,
              ].join('\n'),
            },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: COMPARISON_SCHEMA,
      },
    });

    const response = await withTimeout(requestPromise, env.gemini.textTimeoutMs);
    const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
    const unfenced = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    if (unfenced && unfenced !== 'null') {
      const parsedJson = JSON.parse(unfenced);
      const parsed = comparisonZodSchema.safeParse(parsedJson);
      if (parsed.success) {
        matchedAttributes.push(...parsed.data.matchedAttributes);
        differences.push(...parsed.data.differences);
        summary = parsed.data.summary;
      } else {
        status = 'FAILED';
      }
    } else {
      status = 'FAILED';
    }
  } catch (compareErr) {
    console.warn(
      '[ClaimComparison] Structured comparison failed:',
      compareErr.message,
    );
    status = similarityScore !== null ? 'COMPLETED' : 'FAILED';
  }

  let comparisonStatus = 'REQUIRES_REVIEW';
  if (status === 'FAILED' && similarityScore === null) {
    comparisonStatus = 'UNAVAILABLE';
  } else if (
    similarityScore !== null &&
    similarityScore >= env.matching.threshold
  ) {
    comparisonStatus = 'HIGH_SIMILARITY';
  } else if (similarityScore !== null && similarityScore < 0.5) {
    comparisonStatus = 'LOW_SIMILARITY';
  }

  return {
    status,
    similarityScore,
    comparisonStatus,
    matchedAttributes,
    differences,
    summary:
      summary ||
      (similarityScore !== null
        ? 'Automatic similarity check completed. Please review the submitted details carefully before deciding.'
        : 'Automatic comparison is temporarily unavailable. Please review the submitted details manually.'),
    claimantAiAttributes,
    model: embeddingModelUsed || env.gemini.textModel,
  };
};
