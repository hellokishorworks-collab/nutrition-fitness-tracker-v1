import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { validateAndGroundAiItem } from './src/utils/nutritionCalculations';
import type { ImageValidationStatus } from './src/types';

/**
 * Provisional validation thresholds (configurable via env; document as provisional until benchmarked).
 */
export const PHOTO_VALIDATION_CONFIG = {
  maxImageBase64Length: 25 * 1024 * 1024, // ~18MB binary
  validImageStatuses: new Set<ImageValidationStatus>([
    'food_detected',
    'non_food',
    'ambiguous',
    'unusable_image',
  ]),
} as const;

export function logAiDiagnostic(entry: {
  route: string;
  provider: 'groq' | 'gemini' | 'none';
  model?: string;
  outcome: 'success' | 'rejected' | 'error';
  imageStatus?: ImageValidationStatus;
  errorCode?: string;
  durationMs: number;
  itemCount?: number;
  matchedCount?: number;
  unresolvedCount?: number;
}) {
  // Strictly metadata only — never log API keys, raw base64 images, or user PII
  console.info('[KioAI]', JSON.stringify(entry));
}

dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicit allowlist for built-in sample meal photos (prevents path traversal)
export const SAMPLE_IMAGE_ALLOWLIST: Readonly<Record<string, string>> = Object.freeze({
  'dal_bhat_thali_1791957181433.jpg': path.resolve(__dirname, 'src/assets/images/dal_bhat_thali_1791957181433.jpg'),
  'breakfast_eggs_chiya_1791957182360.jpg': path.resolve(__dirname, 'src/assets/images/breakfast_eggs_chiya_1791957182360.jpg'),
});

export function resolveAllowedSampleImage(imageRef: string): string | null {
  if (!imageRef || imageRef.includes('\0') || imageRef.includes('..') || imageRef.includes('\\')) {
    return null;
  }
  const normalized = imageRef.startsWith('/') ? imageRef.slice(1) : imageRef;
  if (!normalized.startsWith('src/assets/images/')) {
    return null;
  }
  const fileName = normalized.slice('src/assets/images/'.length);
  if (!fileName || fileName.includes('/')) {
    return null;
  }
  return SAMPLE_IMAGE_ALLOWLIST[fileName] ?? null;
}

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/m4a',
  'audio/x-m4a',
  'audio/flac',
]);

export const MAX_IMAGE_BASE64_LENGTH = 25 * 1024 * 1024; // ~18MB binary
export const MAX_AUDIO_BASE64_LENGTH = 12 * 1024 * 1024; // ~9MB binary
export const MAX_MEAL_TEXT_LENGTH = 2000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timerId !== undefined) clearTimeout(timerId);
  });
}

interface ClassifiedAiError {
  status: number;
  code: string;
  message: string;
  nonRetryable: boolean;
}

function classifyGeminiApiError(err: unknown, timeoutSeconds: number): ClassifiedAiError | null {
  const errMsg = err instanceof Error ? err.message : String(err || '');
  const lower = errMsg.toLowerCase();

  if (errMsg === 'REQUEST_TIMEOUT') {
    return {
      status: 504,
      code: 'REQUEST_TIMEOUT',
      message: `AI analysis timed out after ${timeoutSeconds} seconds. Please try again with a smaller image or use manual entry.`,
      nonRetryable: false,
    };
  }
  if (
    errMsg.includes('429') ||
    errMsg.includes('RESOURCE_EXHAUSTED') ||
    lower.includes('rate_limit_exceeded') ||
    lower.includes('rate limit reached')
  ) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message:
        'AI service rate limit reached. Please wait a few seconds and try again, or use manual food entry.',
      nonRetryable: false,
    };
  }
  if (lower.includes('free tier is not available') || lower.includes('set up billing') || lower.includes('billing')) {
    return {
      status: 403,
      code: 'BILLING_REQUIRED',
      message:
        'Your Gemini API key project does not have free-tier access or billing enabled. Enable billing at aistudio.google.com/billing, or switch to a free GROQ_API_KEY in .env.local.',
      nonRetryable: true,
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('invalid api key') || lower.includes('invalid_api_key')) {
    return {
      status: 401,
      code: 'API_KEY_INVALID',
      message:
        'The configured AI API key was rejected as invalid. Please check or replace your key in .env.local.',
      nonRetryable: true,
    };
  }
  if (lower.includes('has not been used in project') || lower.includes('permission_denied')) {
    return {
      status: 403,
      code: 'API_DISABLED',
      message:
        'The Generative Language / Gemini API is disabled for this Google Cloud project. Enable it in Google AI Studio or use a free GROQ_API_KEY.',
      nonRetryable: true,
    };
  }
  return null;
}

const GROQ_JSON_SCHEMA_INSTRUCTIONS = `
CRITICAL VALIDATION RULES:
1. Classify the image into EXACTLY ONE "image_status":
   - "food_detected": Edible food, prepared dishes, ingredients, or beverages are clearly visible and identifiable.
   - "non_food": Landscapes, trees, sky, people, pets, screens/screenshots, documents, vehicles, rooms, objects, or empty plates.
   - "ambiguous": Partially visible food, heavy overlap, unclear contents, or closed food packaging without readable labels.
   - "unusable_image": Extremely blurry, pitch dark, corrupted, washed out, or unrecognizable image.
2. NEVER copy placeholder names or invent food. If image_status is NOT "food_detected" (or isFood is false), you MUST return "isFood": false, "items": [], "mealTitle": "".
3. Do NOT guess micronutrients; omit micronutrients or leave as empty object {} (server computes verified micronutrients from food tables).

Return ONLY a single valid JSON object (no markdown, no explanation) matching this exact schema:
{
  "image_status": "food_detected" | "non_food" | "ambiguous" | "unusable_image",
  "isFood": true | false,
  "detectedScene": "<brief honest description of what is actually shown>",
  "nonFoodReason": "<reason if image_status is not food_detected, otherwise empty string>",
  "mealTitle": "<concise name of the actual meal shown, or empty string if not food_detected>",
  "suggestedMealType": "breakfast" | "lunch" | "dinner" | "snack",
  "overallDescription": "<brief 1-sentence summary of the actual visible scene or meal>",
  "items": [
    {
      "name": "<actual edible food or drink item observed>",
      "portionDescription": "<household portion with approximate gram weight>",
      "quantity": <number>,
      "unit": "<bowl | katori | piece | roti | plate | cup | serving | tbsp | tsp | g>",
      "gramsEstimated": <number>,
      "calories": <number>,
      "protein": <number>,
      "carbs": <number>,
      "fat": <number>,
      "fiber": <number>,
      "confidence": "high" | "medium" | "estimated",
      "likelyIngredients": ["<ingredient>"],
      "preparationAssumption": "<cooking method and oil/ghee assumed>",
      "estimatedOilTsp": <number>
    }
  ],
  "oilAndSauceAssumptions": ["<explicit cooking oil/ghee/sauce assumption>"],
  "uncertaintyNotes": ["<brief caveat about hidden salt, oil, or portion depth>"]
}`;

function extractJsonObject(raw: string): string {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = withoutThink.indexOf('{');
  const lastBrace = withoutThink.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return withoutThink.slice(firstBrace, lastBrace + 1);
  }
  return withoutThink;
}

async function callGroqChatJson(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userContent: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  const isGptOss = model.startsWith('openai/gpt-oss');
  const isQwen = model.startsWith('qwen/');
  const payload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    // Qwen 3.8 free tier enforces 1,000 OTPM; GPT-OSS models support higher output budget for reasoning + JSON
    max_tokens: isQwen ? 900 : 4096,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ],
  };
  if (isGptOss) {
    payload.reasoning_effort = 'low';
  } else {
    payload.response_format = { type: 'json_object' };
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const bodyText = await res.text();
    if (!res.ok) {
      throw new Error(`Groq API ${res.status}: ${bodyText.slice(0, 400)}`);
    }
    const parsed = JSON.parse(bodyText);
    const content = parsed?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      return '';
    }
    const cleaned = extractJsonObject(content);
    // Validate JSON parses cleanly so malformed/truncated generations fall through to the next model
    JSON.parse(cleaned);
    return cleaned;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('REQUEST_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }
}

async function callGroqWhisper(
  apiKey: string,
  model: string,
  audioBase64: string,
  mimeType: string,
  language: string | undefined,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const extMap: Record<string, string> = {
      'audio/webm': 'webm',
      'audio/mp4': 'm4a',
      'audio/m4a': 'm4a',
      'audio/x-m4a': 'm4a',
      'audio/mpeg': 'mp3',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/ogg': 'ogg',
      'audio/flac': 'flac',
      'audio/aac': 'aac',
    };
    const ext = extMap[mimeType.toLowerCase()] || 'webm';
    const buffer = Buffer.from(audioBase64, 'base64');
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mimeType }), `meal_voice.${ext}`);
    form.append('model', model);
    form.append('response_format', 'json');
    if (language === 'ne-NP') {
      form.append('language', 'ne');
    } else if (language === 'en-US' || language === 'en-IN') {
      form.append('language', 'en');
    }
    form.append(
      'prompt',
      'Spoken meal log with South Asian and Nepali food terms: Dal Bhat, Tarkari, Roti, Momo, Chiya, Chiura, Bhatmas, Saag, Achar.'
    );

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: controller.signal,
    });
    const bodyText = await res.text();
    if (!res.ok) {
      throw new Error(`Groq Whisper ${res.status}: ${bodyText.slice(0, 400)}`);
    }
    const parsed = JSON.parse(bodyText);
    return typeof parsed?.text === 'string' ? parsed.text.trim() : '';
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('REQUEST_TIMEOUT');
    }
    throw err;
  } finally {
    clearTimeout(timerId);
  }
}

function nonNegativeRound(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.round(val)) : fallback;
}

function nonNegativeOneDecimal(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.round(val * 10) / 10)
    : fallback;
}

// JSON Schema for structured food photo & text analysis
const foodAnalysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    image_status: {
      type: Type.STRING,
      description: 'Mandatory 4-state classification: food_detected, non_food, ambiguous, or unusable_image.',
    },
    isFood: {
      type: Type.BOOLEAN,
      description: 'True ONLY if image_status is food_detected and edible food or beverages are clearly visible. False for non_food, ambiguous, or unusable_image.',
    },
    detectedScene: {
      type: Type.STRING,
      description: 'Short objective description of what is actually visible in the image.',
    },
    nonFoodReason: {
      type: Type.STRING,
      description: 'Brief explanation if image_status is not food_detected; empty string if food_detected.',
    },
    mealTitle: {
      type: Type.STRING,
      description: 'Concise descriptive name for the actual meal shown, or empty string if isFood is false.',
    },
    suggestedMealType: {
      type: Type.STRING,
      description: 'Suggested meal category: breakfast, lunch, dinner, or snack.',
    },
    overallDescription: {
      type: Type.STRING,
      description: 'Brief visual summary of the foods present on the plate or bowl.',
    },
    items: {
      type: Type.ARRAY,
      description: 'List of individual food components identified in the photograph.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: 'Name of the specific food item or dish.',
          },
          portionDescription: {
            type: Type.STRING,
            description: 'Human-readable estimated portion (e.g., 1 medium katori, 150g, 2 pieces, 1 plate).',
          },
          quantity: {
            type: Type.NUMBER,
            description: 'Numeric quantity multiplier (e.g. 1, 2, 0.5).',
          },
          unit: {
            type: Type.STRING,
            description: 'Serving unit (portion, bowl, plate, cup, piece, slice, glass).',
          },
          gramsEstimated: {
            type: Type.NUMBER,
            description: 'Estimated net weight in grams based on visual geometry and customary food density.',
          },
          calories: {
            type: Type.NUMBER,
            description: 'Estimated total energy in kilocalories (kcal).',
          },
          protein: {
            type: Type.NUMBER,
            description: 'Estimated protein in grams.',
          },
          carbs: {
            type: Type.NUMBER,
            description: 'Estimated carbohydrates in grams.',
          },
          fat: {
            type: Type.NUMBER,
            description: 'Estimated fat in grams.',
          },
          fiber: {
            type: Type.NUMBER,
            description: 'Estimated dietary fiber in grams.',
          },
          confidence: {
            type: Type.STRING,
            description: 'Confidence level: high, medium, or estimated.',
          },
          likelyIngredients: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Likely ingredients identified in this component.',
          },
          preparationAssumption: {
            type: Type.STRING,
            description: 'Cooking method, oil, or sauce assumptions (e.g. Sautéed with approx 1 tsp mustard oil, Steamed without added fat).',
          },
          estimatedOilTsp: {
            type: Type.NUMBER,
            description: 'Estimated teaspoons of added cooking oil or ghee included in this item (0 if steamed/raw/boiled).',
          },
          micronutrients: {
            type: Type.OBJECT,
            properties: {
              ironMg: { type: Type.NUMBER, description: 'Iron in milligrams (mg)' },
              calciumMg: { type: Type.NUMBER, description: 'Calcium in milligrams (mg)' },
              potassiumMg: { type: Type.NUMBER, description: 'Potassium in milligrams (mg)' },
              sodiumMg: { type: Type.NUMBER, description: 'Sodium in milligrams (mg)' },
              vitCMg: { type: Type.NUMBER, description: 'Vitamin C in milligrams (mg)' },
              vitB12Mcg: { type: Type.NUMBER, description: 'Vitamin B12 in micrograms (mcg)' },
              magnesiumMg: { type: Type.NUMBER, description: 'Magnesium in milligrams (mg)' },
              zincMg: { type: Type.NUMBER, description: 'Zinc in milligrams (mg)' },
              vitAIu: { type: Type.NUMBER, description: 'Vitamin A in International Units (IU)' },
            },
          },
        },
        required: [
          'name',
          'portionDescription',
          'quantity',
          'unit',
          'gramsEstimated',
          'calories',
          'protein',
          'carbs',
          'fat',
          'fiber',
          'confidence',
          'preparationAssumption',
        ],
      },
    },
    oilAndSauceAssumptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Detailed assumptions regarding invisible cooking oils, ghee, gravies, dressings, or sauces.',
    },
    uncertaintyNotes: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Clear caveats reminding the user that photographs cannot reliably reveal exact weight, internal dish depth, or hidden sugars/oils.',
    },
  },
  required: [
    'mealTitle',
    'suggestedMealType',
    'overallDescription',
    'items',
    'oilAndSauceAssumptions',
    'uncertaintyNotes',
  ],
};

// Scientific Nutrition System Instruction strictly enforcing USDA / ICMR-NIN IFCT standards & Atwater factors
const SCIENTIFIC_NUTRITION_SYSTEM_INSTRUCTION = `You are a scientific nutritional biochemist and senior clinical dietitian specializing in precise food composition analysis across South Asian and global home-cooked cuisine (including Nepali dishes: Dal Bhat Tarkari, Roti, Chicken/Mutton Curry, Momo, Kwati, Chiura, Bhatmas, Saag, Chana, Rajma, Soya Chunks, Sel Roti, Chiya, etc.).

CRITICAL SCIENTIFIC ACCURACY RULES (REAL NUMBERS ONLY - NO ARBITRARY GUESSES):
1. GROUNDING IN OFFICIAL FOOD COMPOSITION STANDARDS:
   - Base all macronutrient and micronutrient values strictly on verified biochemical food composition data from:
     * USDA FoodData Central (FDC)
     * ICMR-NIN Indian Food Composition Tables (IFCT 2017)
     * Nepal Department of Food Technology and Quality Control (DFTQC) Food Composition Database.
   - Do NOT produce wild, arbitrary round numbers or loose assumptions.

2. MATHEMATICAL CONSISTENCY (AVAILABLE-CARB ATWATER FACTORS):
   - Total Carbohydrates (carbs) INCLUDES Dietary Fiber (fiber), matching USDA FDC & ICMR-NIN IFCT 2017.
   - NEVER double-count fiber. For every food item, total calories MUST mathematically match:
     kcal = (Protein * 4) + (max(0, Carbs - Fiber) * 4) + (Fat * 9) + (Fiber * 2)
     Any deviation greater than 3% is chemically invalid and must be corrected.
   - Fiber must never exceed Total Carbohydrates, and (Protein + Carbs + Fat) must never exceed gramsEstimated.

3. PHYSICAL PORTION MASS & VOLUME ESTIMATION:
   - Deconstruct composite plates into discrete items and realistic net gram weights:
     * 1 standard South Asian katori / small bowl = 150ml volume (~150g liquid dal, ~130g dry sabzi/tarkari).
     * 1 standard tawa roti/chapati = 30-35g dry whole wheat flour dough = ~40g cooked roti (~110 kcal, 3.4g P, 22g C, 1.1g F, 3g fiber).
     * 1 cup / katori cooked white rice = 150-160g cooked (~195-205 kcal, 4.1g P, 43g C, 0.5g F).
     * 1 boiled whole large egg = 50g (~74 kcal, 6.3g P, 0.4g C, 5.0g F).
     * 1 plate chicken momo (10 pcs) = ~220g (~380 kcal, 22g P, 45g C, 12.5g F).
     * Raw salad (cucumber, radish/mula, carrot) = ~100g (~20-25 kcal, negligible fat).

4. EXPLICIT COOKING MEDIUM & FATS AUDIT:
   - Invisible cooking oil and ghee have high energy density (9 kcal/g) and must be explicitly calculated:
     * 1 standard teaspoon (tsp) mustard oil, vegetable oil, or ghee = 4.5g fat = ~40.5 kcal.
     * 1 tablespoon (tbsp) = 14g fat = ~126 kcal.
     * In preparationAssumption, explicitly state the cooking oil/ghee accounted for.

5. VERIFIED REAL MICRONUTRIENTS (NO FICTIONAL FILLERS):
   - Calculate real micronutrient values grounded in the constituent ingredients per estimated weight:
     * ironMg (mg), calciumMg (mg), potassiumMg (mg), sodiumMg (mg), vitCMg (mg), vitB12Mcg (mcg), magnesiumMg (mg), zincMg (mg), vitAIu (IU).
     * Sodium: Account for typical home seasoning (1/4 tsp salt ~ 575mg sodium across a meal portion).

6. TRANSPARENCY & CAVEATS:
   - Provide realistic confidence levels ('high', 'medium', 'estimated').
   - In uncertaintyNotes, remind user of parameters that photographs or text descriptions cannot observe (exact salt, hidden sugar in beverages, gravy depth).`;

export interface AiClientLike {
  models: {
    generateContent: (params: any) => Promise<{ text?: string }>;
  };
}

export interface CreateApiAppOptions {
  aiClient?: AiClientLike;
  apiKey?: string;
  groqApiKey?: string;
  maxRequestsPerWindow?: number;
  windowMs?: number;
  trustProxy?: boolean;
  photoTimeoutMs?: number;
  textTimeoutMs?: number;
  voiceTimeoutMs?: number;
}

export interface PhotoValidationDecision {
  ok: boolean;
  httpStatus: number;
  imageStatus: ImageValidationStatus;
  errorCode?: string;
  detectedScene: string;
  error?: string;
  rawItems: any[];
}

const INVALID_ITEM_NAME_RE =
  /^(none|no food|not food|n\/a|null|unknown|nothing|empty|non-food|unidentified|placeholder)$/i;

/**
 * Deterministic server-side 4-state image validation gate.
 * Rejects missing classifications, contradictory flags, non-food scenes, ambiguous scenes,
 * unusable images, and empty/placeholder item arrays before any nutrition totals are produced.
 */
export function validateFoodPhotoAnalysisPayload(parsedData: any): PhotoValidationDecision {
  if (!parsedData || typeof parsedData !== 'object') {
    return {
      ok: false,
      httpStatus: 502,
      imageStatus: 'unusable_image',
      errorCode: 'INVALID_MODEL_RESPONSE',
      detectedScene: '',
      error: 'Model returned an invalid response payload. Please retry or log manually.',
      rawItems: [],
    };
  }

  const detectedScene = String(parsedData.detectedScene || parsedData.overallDescription || '')
    .trim()
    .slice(0, 180);
  const nonFoodReason = String(parsedData.nonFoodReason || '').trim().slice(0, 220);

  const rawStatus =
    typeof parsedData.image_status === 'string'
      ? parsedData.image_status.trim().toLowerCase()
      : undefined;
  const hasValidStatus =
    rawStatus !== undefined &&
    PHOTO_VALIDATION_CONFIG.validImageStatuses.has(rawStatus as ImageValidationStatus);

  const hasExplicitIsFood = typeof parsedData.isFood === 'boolean';
  const isFoodValue = hasExplicitIsFood
    ? parsedData.isFood
    : typeof parsedData.isFood === 'string' && ['true', 'false'].includes(parsedData.isFood.toLowerCase())
    ? parsedData.isFood.toLowerCase() === 'true'
    : undefined;

  // Missing classification must cause rejection
  if (!hasValidStatus && isFoodValue === undefined) {
    return {
      ok: false,
      httpStatus: 502,
      imageStatus: 'ambiguous',
      errorCode: 'INVALID_MODEL_RESPONSE',
      detectedScene,
      error:
        'Image classification was missing from the AI response. Please retry with a clearer meal photo or log manually.',
      rawItems: [],
    };
  }

  const resolvedStatus: ImageValidationStatus = hasValidStatus
    ? (rawStatus as ImageValidationStatus)
    : isFoodValue
    ? 'food_detected'
    : 'non_food';

  // Contradictory fields must cause rejection
  if (isFoodValue === false && resolvedStatus === 'food_detected') {
    return {
      ok: false,
      httpStatus: 422,
      imageStatus: 'non_food',
      errorCode: 'NOT_FOOD_IMAGE',
      detectedScene,
      error:
        'Contradictory food classification detected. No nutrition was calculated — please capture a clear food photo.',
      rawItems: [],
    };
  }

  if (resolvedStatus === 'unusable_image') {
    return {
      ok: false,
      httpStatus: 422,
      imageStatus: 'unusable_image',
      errorCode: 'UNUSABLE_IMAGE',
      detectedScene,
      error: nonFoodReason
        ? `Photo is too unclear to analyze: ${nonFoodReason}`
        : 'This photo is too blurry, dark, or unclear to identify food reliably. Please take a sharper, well-lit photograph.',
      rawItems: [],
    };
  }

  if (resolvedStatus === 'ambiguous') {
    return {
      ok: false,
      httpStatus: 422,
      imageStatus: 'ambiguous',
      errorCode: 'AMBIGUOUS_IMAGE',
      detectedScene,
      error: nonFoodReason
        ? `Meal is ambiguous: ${nonFoodReason}`
        : detectedScene
        ? `Food contents are too unclear to estimate reliably (${detectedScene}). Please take a clearer top-down photo or pick foods from the verified database.`
        : 'Food contents are too unclear or partially obscured. Please take another photo or select dishes from the verified database.',
      rawItems: [],
    };
  }

  if (resolvedStatus === 'non_food' || isFoodValue === false) {
    return {
      ok: false,
      httpStatus: 422,
      imageStatus: 'non_food',
      errorCode: 'NOT_FOOD_IMAGE',
      detectedScene,
      error: nonFoodReason
        ? `No food detected: ${nonFoodReason}`
        : detectedScene
        ? `No food or drink was detected in this photo (appears to show: ${detectedScene}). Please upload a clear meal photo.`
        : 'No food or drink was detected in this photo. Please capture or choose a clear meal photo.',
      rawItems: [],
    };
  }

  const rawItems = Array.isArray(parsedData.items)
    ? parsedData.items.filter(
        (item: any) =>
          item &&
          typeof item.name === 'string' &&
          item.name.trim().length > 0 &&
          !INVALID_ITEM_NAME_RE.test(item.name.trim())
      )
    : [];

  if (rawItems.length === 0) {
    return {
      ok: false,
      httpStatus: 422,
      imageStatus: 'ambiguous',
      errorCode: 'AMBIGUOUS_IMAGE',
      detectedScene,
      error: detectedScene
        ? `Could not identify distinct food items reliably (${detectedScene}). Please retake the photo or pick foods from the verified database.`
        : 'Could not identify distinct food items in this photograph. Please try a clearer angle or log manually.',
      rawItems: [],
    };
  }

  return {
    ok: true,
    httpStatus: 200,
    imageStatus: 'food_detected',
    detectedScene,
    rawItems,
  };
}

function sanitizeParsedItems(items: any[], idPrefix: string, source: 'ai_text' | 'ai_photo', defaultConfidence: 'high' | 'medium') {
  const allValidationNotes: string[] = [];
  const groundedItems = items.map((item: any, idx: number) => {
    const rawMicros = item.micronutrients && typeof item.micronutrients === 'object' ? {
      ironMg: typeof item.micronutrients.ironMg === 'number' && Number.isFinite(item.micronutrients.ironMg) ? Math.max(0, Math.round(item.micronutrients.ironMg * 10) / 10) : undefined,
      calciumMg: typeof item.micronutrients.calciumMg === 'number' && Number.isFinite(item.micronutrients.calciumMg) ? Math.max(0, Math.round(item.micronutrients.calciumMg)) : undefined,
      potassiumMg: typeof item.micronutrients.potassiumMg === 'number' && Number.isFinite(item.micronutrients.potassiumMg) ? Math.max(0, Math.round(item.micronutrients.potassiumMg)) : undefined,
      sodiumMg: typeof item.micronutrients.sodiumMg === 'number' && Number.isFinite(item.micronutrients.sodiumMg) ? Math.max(0, Math.round(item.micronutrients.sodiumMg)) : undefined,
      vitCMg: typeof item.micronutrients.vitCMg === 'number' && Number.isFinite(item.micronutrients.vitCMg) ? Math.max(0, Math.round(item.micronutrients.vitCMg)) : undefined,
      vitB12Mcg: typeof item.micronutrients.vitB12Mcg === 'number' && Number.isFinite(item.micronutrients.vitB12Mcg) ? Math.max(0, Math.round(item.micronutrients.vitB12Mcg * 10) / 10) : undefined,
      magnesiumMg: typeof item.micronutrients.magnesiumMg === 'number' && Number.isFinite(item.micronutrients.magnesiumMg) ? Math.max(0, Math.round(item.micronutrients.magnesiumMg)) : undefined,
      zincMg: typeof item.micronutrients.zincMg === 'number' && Number.isFinite(item.micronutrients.zincMg) ? Math.max(0, Math.round(item.micronutrients.zincMg * 10) / 10) : undefined,
      vitAIu: typeof item.micronutrients.vitAIu === 'number' && Number.isFinite(item.micronutrients.vitAIu) ? Math.max(0, Math.round(item.micronutrients.vitAIu)) : undefined,
    } : undefined;

    const { item: validated, validationNotes } = validateAndGroundAiItem({
      id: `${idPrefix}_${Date.now().toString(36)}_${idx}`,
      name: String(item.name || 'Estimated Food').slice(0, 120),
      portionDescription: String(item.portionDescription || '1 standard portion').slice(0, 160),
      quantity: typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1,
      unit: String(item.unit || 'portion').slice(0, 40),
      gramsEstimated: nonNegativeRound(item.gramsEstimated, 100),
      calories: nonNegativeRound(item.calories, 100),
      protein: nonNegativeOneDecimal(item.protein, 0),
      carbs: nonNegativeOneDecimal(item.carbs, 0),
      fat: nonNegativeOneDecimal(item.fat, 0),
      fiber: nonNegativeOneDecimal(item.fiber, 0),
      confidence: ['high', 'medium', 'estimated'].includes(item.confidence) ? item.confidence : defaultConfidence,
      source,
      likelyIngredients: Array.isArray(item.likelyIngredients)
        ? item.likelyIngredients.slice(0, 20).map((ing: unknown) => String(ing))
        : [],
      preparationAssumption: String(item.preparationAssumption || 'Customary home preparation assumed.').slice(0, 240),
      estimatedOilTsp:
        typeof item.estimatedOilTsp === 'number' && Number.isFinite(item.estimatedOilTsp)
          ? Math.max(0, Math.round(item.estimatedOilTsp * 10) / 10)
          : undefined,
      micronutrients: rawMicros,
    });

    allValidationNotes.push(...validationNotes);
    return validated;
  });

  return { items: groundedItems, validationNotes: allValidationNotes };
}

export function createApiApp(options: CreateApiAppOptions = {}) {
  const app = express();
  const rawApiKey =
    options.apiKey !== undefined
      ? options.apiKey
      : process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.API_KEY;
  const configuredApiKey =
    rawApiKey &&
    rawApiKey.trim() !== '' &&
    rawApiKey.trim() !== 'MY_GEMINI_API_KEY' &&
    rawApiKey.trim() !== 'your_gemini_api_key_here'
      ? rawApiKey.trim()
      : undefined;

  // Prefer Groq free tier when configured (unless a mock Gemini aiClient was injected in tests)
  const rawGroqKey =
    options.groqApiKey !== undefined
      ? options.groqApiKey
      : options.aiClient
      ? undefined
      : process.env.GROQ_API_KEY;
  const configuredGroqKey =
    rawGroqKey &&
    rawGroqKey.trim() !== '' &&
    rawGroqKey.trim() !== 'MY_GROQ_API_KEY'
      ? rawGroqKey.trim()
      : undefined;

  const hasAnyAiKey = Boolean(configuredGroqKey || configuredApiKey);

  const ai: AiClientLike | null =
    options.aiClient ||
    (configuredApiKey
      ? new GoogleGenAI({
          apiKey: configuredApiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        })
      : null);

  const trustProxy = options.trustProxy ?? process.env.TRUST_PROXY === 'true';
  if (trustProxy) {
    app.set('trust proxy', 1);
  }

  // Baseline security headers
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Same-origin guard for browser POST requests to /api/*
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }
    const originHeader = req.headers.origin;
    if (originHeader) {
      try {
        const originUrl = new URL(originHeader);
        const hostHeader = req.headers.host;
        const allowedHosts = new Set<string>();
        if (hostHeader) allowedHosts.add(hostHeader.toLowerCase());
        if (process.env.APP_URL) {
          try {
            allowedHosts.add(new URL(process.env.APP_URL).host.toLowerCase());
          } catch {
            // ignore malformed APP_URL
          }
        }
        if (allowedHosts.size > 0 && !allowedHosts.has(originUrl.host.toLowerCase())) {
          res.status(403).json({ error: 'Cross-origin API requests are not permitted.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  // In-memory rate limiting with periodic eviction (Max 20 AI analyses per 15-minute rolling window per IP)
  interface RateLimitRecord {
    timestamps: number[];
  }
  const rateLimitMap = new Map<string, RateLimitRecord>();
  const RATE_LIMIT_WINDOW_MS = options.windowMs ?? 15 * 60 * 1000;
  const MAX_REQUESTS_PER_WINDOW = options.maxRequestsPerWindow ?? 20;
  const MAX_TRACKED_IPS = 5000;
  const PHOTO_TIMEOUT_MS = options.photoTimeoutMs ?? 28000;
  const TEXT_TIMEOUT_MS = options.textTimeoutMs ?? 25000;
  const VOICE_TIMEOUT_MS = options.voiceTimeoutMs ?? 25000;

  function getClientIp(req: Request): string {
    return req.ip || req.socket.remoteAddress || '127.0.0.1';
  }

  function pruneRateLimitMap(now: number) {
    if (rateLimitMap.size <= MAX_TRACKED_IPS) return;
    for (const [ip, rec] of rateLimitMap.entries()) {
      const active = rec.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (active.length === 0) {
        rateLimitMap.delete(ip);
      } else {
        rec.timestamps = active;
      }
    }
  }

  function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetMs: number } {
    const now = Date.now();
    pruneRateLimitMap(now);

    let record = rateLimitMap.get(ip);
    if (!record) {
      record = { timestamps: [] };
      rateLimitMap.set(ip, record);
    }
    record.timestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (record.timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
      const oldest = record.timestamps[0];
      const resetMs = RATE_LIMIT_WINDOW_MS - (now - oldest);
      return { allowed: false, remaining: 0, resetMs };
    }
    record.timestamps.push(now);
    return {
      allowed: true,
      remaining: MAX_REQUESTS_PER_WINDOW - record.timestamps.length,
      resetMs: RATE_LIMIT_WINDOW_MS,
    };
  }

  // Route-scoped body parsers (avoid 30MB global DoS surface)
  const smallJsonParser = express.json({ limit: '256kb' });
  const voiceJsonParser = express.json({ limit: '14mb' });
  const photoJsonParser = express.json({ limit: '28mb' });

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Kio Health Food AI Engine',
      hasApiKey: hasAnyAiKey,
      provider: configuredGroqKey ? 'groq' : configuredApiKey ? 'gemini' : 'none',
    });
  });

  // Service Usage and Privacy Monitoring Endpoint
  app.get('/api/service-usage', (req: Request, res: Response) => {
    const clientIp = getClientIp(req);
    const now = Date.now();
    const record = rateLimitMap.get(clientIp);
    const activeTimestamps = record ? record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS) : [];
    const remaining = Math.max(0, MAX_REQUESTS_PER_WINDOW - activeTimestamps.length);

    res.json({
      rateLimit: {
        maxRequests: MAX_REQUESTS_PER_WINDOW,
        windowMinutes: Math.round(RATE_LIMIT_WINDOW_MS / 60000),
        usedInWindow: activeTimestamps.length,
        remaining,
      },
      clientMaxDimensionPx: 1280,
      jpegQuality: 0.82,
      privacy: {
        dataRetentionPolicy: 'zero-storage-ephemeral',
        photoStoredOnDisk: false,
        photoStoredInCloudBucket: false,
        retentionDurationSeconds: 0,
        geminiDataSent: ['image/jpeg base64', 'optional user text notes'],
      },
      costControls: {
        clientCompressionRecommended: true,
        maxUploadBytes: 18 * 1024 * 1024,
        aiModel: configuredGroqKey
          ? 'Groq Qwen 3.8 27B Vision + Whisper Turbo (Free Tier)'
          : 'gemini-4-argon (fallback: gemini-3.8-flash)',
        freeFallbackAvailable: 'Manual text/search logging incurs zero AI quota',
      },
    });
  });

  // Voice Audio Transcription API Endpoint (Gemini Audio Fallback)
  app.post('/api/transcribe-voice', voiceJsonParser, async (req: Request, res: Response) => {
    try {
      const clientIp = getClientIp(req);
      const rateCheck = checkRateLimit(clientIp);
      res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
      res.setHeader('X-RateLimit-Remaining', String(rateCheck.remaining));

      if (!rateCheck.allowed) {
        res.status(429).json({
          error: `Rate limit reached. Please retry in ${Math.ceil(rateCheck.resetMs / 60000)} minutes.`,
        });
        return;
      }

      const { audio, mimeType, language } = req.body || {};
      if (!audio || typeof audio !== 'string') {
        res.status(400).json({ error: 'Audio data is required for transcription.' });
        return;
      }

      let rawBase64 = audio;
      let detectedMime = typeof mimeType === 'string' && mimeType ? mimeType : 'audio/webm';
      if (audio.startsWith('data:')) {
        const matches = audio.match(/^data:([^;]+)(?:;[^,]+)*;base64,(.+)$/);
        if (!matches) {
          res.status(400).json({ error: 'Malformed data URL format for audio.' });
          return;
        }
        detectedMime = matches[1];
        rawBase64 = matches[2];
      }

      // Sanitize mime type: e.g. "audio/webm;codecs=opus" -> "audio/webm"
      detectedMime = detectedMime.split(';')[0].trim().toLowerCase();
      if (!detectedMime || detectedMime === 'application/octet-stream') {
        detectedMime = 'audio/webm';
      }

      if (!ALLOWED_AUDIO_MIMES.has(detectedMime)) {
        res.status(400).json({
          error: `Unsupported audio format (${detectedMime}). Supported formats are WebM, MP4/M4A, MP3, WAV, OGG, and AAC.`,
        });
        return;
      }

      if (rawBase64.length > MAX_AUDIO_BASE64_LENGTH) {
        res.status(413).json({
          error: 'Audio clip is too large (exceeds 9MB limit). Please record a shorter clip.',
        });
        return;
      }

      if (!hasAnyAiKey) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'No AI API key configured on server. Add GROQ_API_KEY (free) or GEMINI_API_KEY in .env.local.',
        });
        return;
      }

      const langHint = typeof language === 'string' && ['ne-NP', 'en-US', 'en-IN'].includes(language)
        ? ` Preferred spoken language hint: ${language}.`
        : '';

      let transcriptText = '';
      let usedModel = '';
      let lastModelError: any = null;

      // Prefer Groq Whisper Free Tier when GROQ_API_KEY is configured
      if (configuredGroqKey) {
        for (const groqModel of ['whisper-large-v3-turbo', 'whisper-large-v3']) {
          try {
            transcriptText = await callGroqWhisper(
              configuredGroqKey,
              groqModel,
              rawBase64,
              detectedMime,
              typeof language === 'string' ? language : undefined,
              VOICE_TIMEOUT_MS
            );
            if (transcriptText) {
              usedModel = `groq/${groqModel}`;
              break;
            }
          } catch (err: any) {
            console.warn(`Groq Whisper error with ${groqModel}:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(VOICE_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      // Gemini Audio Fallback / Primary
      if (!transcriptText && configuredApiKey && ai) {
        const modelsToTry = ['gemini-3.5-transcribe', 'gemini-3.8-flash', 'gemini-2.5-flash'];
        for (const modelName of modelsToTry) {
          try {
            const response = await withTimeout(
              ai.models.generateContent({
                model: modelName,
                contents: [
                  {
                    inlineData: {
                      mimeType: detectedMime,
                      data: rawBase64,
                    },
                  },
                  {
                    text: `Transcribe this spoken food log audio into clear, natural plain text. The user is speaking what they ate or drank (which may include Nepali or South Asian food terms such as Dal Bhat, Tarkari, Roti, Momo, Chiya, Chowmein, Chiura, Bhatmas, etc.).${langHint} Output only the clean transcribed spoken words without commentary, quotes, or markdown formatting.`,
                  },
                ],
              }),
              VOICE_TIMEOUT_MS
            );
            transcriptText = response.text?.trim() || '';
            if (transcriptText) {
              usedModel = modelName;
              break;
            }
          } catch (err: any) {
            console.warn(`Voice transcription error with ${modelName}:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(VOICE_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      if (!transcriptText) {
        const classified = classifyGeminiApiError(lastModelError, Math.round(VOICE_TIMEOUT_MS / 1000));
        if (classified) {
          res.status(classified.status).json({ code: classified.code, error: classified.message });
          return;
        }
        res.status(502).json({ error: 'Could not transcribe speech. Please try speaking again or use text entry.' });
        return;
      }

      res.json({ success: true, text: transcriptText, modelUsed: usedModel });
    } catch (err: any) {
      console.error('Audio transcription endpoint error:', err);
      res.status(500).json({ error: 'Internal server error processing audio transcription.' });
    }
  });

  // Natural Language & Voice Food Nutrition Calculation AI Endpoint
  app.post('/api/calculate-nutrition-ai', smallJsonParser, async (req: Request, res: Response) => {
    try {
      const clientIp = getClientIp(req);
      const rateCheck = checkRateLimit(clientIp);
      res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
      res.setHeader('X-RateLimit-Remaining', String(rateCheck.remaining));

      if (!rateCheck.allowed) {
        res.status(429).json({
          error: `AI rate limit reached (${MAX_REQUESTS_PER_WINDOW} analyses per ${Math.round(RATE_LIMIT_WINDOW_MS / 60000)} min). Please retry in ${Math.ceil(rateCheck.resetMs / 60000)} minutes, or use manual food logging.`,
        });
        return;
      }

      const { text, mealType, userNotes } = req.body || {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Text description of meal is required.' });
        return;
      }
      if (text.length > MAX_MEAL_TEXT_LENGTH) {
        res.status(400).json({ error: `Meal description exceeds maximum length of ${MAX_MEAL_TEXT_LENGTH} characters.` });
        return;
      }

      if (!hasAnyAiKey) {
        res.status(503).json({
          code: 'API_KEY_MISSING',
          error: 'No AI API key configured on server. Add GROQ_API_KEY (free) or GEMINI_API_KEY in .env.local.',
        });
        return;
      }

      const safeMealType = typeof mealType === 'string' && ['breakfast', 'lunch', 'dinner', 'snack'].includes(mealType) ? mealType : '';
      const safeUserNotes = typeof userNotes === 'string' ? userNotes.slice(0, 500) : '';

      const promptText = `Perform rigorous biochemical food composition analysis for this meal entry:
"${text.trim()}"
${safeMealType ? `Contextual Meal Type: ${safeMealType}` : ''}
${safeUserNotes ? `Additional user notes: "${safeUserNotes}"` : ''}

Identify every distinct food item, calculate exact portions and weights in grams, calculate calories and macronutrients strictly obeying Available-Carb Atwater factors (kcal = 4*P + 4*max(0, C - Fib) + 9*F + 2*Fib where Total Carbs includes Fiber), identify likely ingredients, report estimatedOilTsp (teaspoons of oil/ghee assumed), and calculate verified micronutrients (Iron, Calcium, Potassium, Sodium, Vit C, Vit B12, Magnesium, Zinc, Vit A).`;

      let jsonText = '';
      let usedModel = '';
      let lastModelError: any = null;

      // Prefer Groq Free Tier text models (separate OTPM bucket from Qwen Vision)
      if (configuredGroqKey) {
        const groqTextModels = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
        for (const groqModel of groqTextModels) {
          try {
            jsonText = await callGroqChatJson(
              configuredGroqKey,
              groqModel,
              `${SCIENTIFIC_NUTRITION_SYSTEM_INSTRUCTION}\n${GROQ_JSON_SCHEMA_INSTRUCTIONS}`,
              promptText,
              TEXT_TIMEOUT_MS
            );
            if (jsonText) {
              usedModel = `groq/${groqModel}`;
              break;
            }
          } catch (err: any) {
            console.warn(`Groq model ${groqModel} failed in calculate-nutrition-ai:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(TEXT_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      // Gemini Fallback / Primary
      if (!jsonText && configuredApiKey && ai) {
        const modelsToTry = ['gemini-4-argon', 'gemini-3.8-flash', 'gemini-2.5-flash'];
        for (const modelName of modelsToTry) {
          try {
            const response = await withTimeout(
              ai.models.generateContent({
                model: modelName,
                contents: promptText,
                config: {
                  systemInstruction: SCIENTIFIC_NUTRITION_SYSTEM_INSTRUCTION,
                  responseMimeType: 'application/json',
                  responseSchema: foodAnalysisResponseSchema,
                  temperature: 0.1,
                },
              }),
              TEXT_TIMEOUT_MS
            );
            jsonText = response.text?.trim() || '';
            if (jsonText) {
              usedModel = modelName;
              break;
            }
          } catch (err: any) {
            console.warn(`Model ${modelName} attempt failed in calculate-nutrition-ai:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(TEXT_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      if (!jsonText) {
        throw lastModelError || new Error('All AI model candidate attempts failed to produce valid output.');
      }

      let parsedData: any;
      try {
        parsedData = JSON.parse(jsonText);
      } catch {
        res.status(502).json({ error: 'Received malformed JSON from the AI service. Please retry or enter manually.' });
        return;
      }

      if (!parsedData.mealTitle || !Array.isArray(parsedData.items) || parsedData.items.length === 0) {
        res.status(502).json({ error: 'AI analysis could not identify distinct food items in this description.' });
        return;
      }

      const { items: validatedItems, validationNotes } = sanitizeParsedItems(parsedData.items, 'ai_text', 'ai_text', 'high');
      const baseUncertainty = Array.isArray(parsedData.uncertaintyNotes) ? parsedData.uncertaintyNotes.map(String) : [];

      res.json({
        success: true,
        mealTitle: String(parsedData.mealTitle).slice(0, 120),
        suggestedMealType: ['breakfast', 'lunch', 'dinner', 'snack'].includes(parsedData.suggestedMealType)
          ? parsedData.suggestedMealType
          : 'lunch',
        overallDescription: String(parsedData.overallDescription || '').slice(0, 400),
        items: validatedItems,
        oilAndSauceAssumptions: Array.isArray(parsedData.oilAndSauceAssumptions) ? parsedData.oilAndSauceAssumptions.map(String) : [],
        uncertaintyNotes: [...baseUncertainty, ...validationNotes],
        modelUsed: usedModel,
      });
    } catch (err: any) {
      console.error('Calculate nutrition AI error:', err);
      const classified = classifyGeminiApiError(err, Math.round(TEXT_TIMEOUT_MS / 1000));
      if (classified) {
        res.status(classified.status).json({ code: classified.code, error: classified.message });
        return;
      }
      res.status(500).json({ error: 'Error calculating nutrition with AI. Please retry or use manual entry.' });
    }
  });

  // Food Photo Analysis API Endpoint
  app.post('/api/analyze-food-photo', photoJsonParser, async (req: Request, res: Response) => {
    const startedAt = Date.now();
    const activeProvider: 'groq' | 'gemini' | 'none' = configuredGroqKey
      ? 'groq'
      : configuredApiKey
      ? 'gemini'
      : 'none';
    try {
      const clientIp = getClientIp(req);

      // 0. Enforce Rate Limiting & Cost Controls
      const rateCheck = checkRateLimit(clientIp);
      res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
      res.setHeader('X-RateLimit-Remaining', String(rateCheck.remaining));

      if (!rateCheck.allowed) {
        logAiDiagnostic({
          route: '/api/analyze-food-photo',
          provider: activeProvider,
          outcome: 'rejected',
          errorCode: 'RATE_LIMITED',
          durationMs: Date.now() - startedAt,
        });
        res.status(429).json({
          success: false,
          code: 'RATE_LIMITED',
          error: `AI analysis rate limit reached (${MAX_REQUESTS_PER_WINDOW} analyses per ${Math.round(RATE_LIMIT_WINDOW_MS / 60000)} min). Please retry in ${Math.ceil(rateCheck.resetMs / 60000)} minutes, or use manual food logging.`,
        });
        return;
      }

      const { image, mimeType, userNotes } = req.body || {};

      // 1. Validate payload presence
      if (!image || typeof image !== 'string' || !image.trim()) {
        res.status(400).json({
          success: false,
          code: 'INVALID_IMAGE',
          error: 'Image data is required. Please capture or select a valid food photo.',
        });
        return;
      }

      // 2. Extract base64 and mime type (strict allowlist for built-in sample photos)
      let rawBase64 = image.trim();
      let detectedMime = typeof mimeType === 'string' && mimeType ? mimeType : 'image/jpeg';

      if (rawBase64.startsWith('data:')) {
        const matches = rawBase64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
        if (matches) {
          detectedMime = matches[1];
          rawBase64 = matches[2];
        } else {
          res.status(400).json({
            success: false,
            code: 'INVALID_IMAGE',
            error: 'Malformed data URL format for image.',
          });
          return;
        }
      } else if (
        rawBase64.startsWith('src/') ||
        rawBase64.includes('..') ||
        rawBase64.includes('\\') ||
        (rawBase64.startsWith('/') && !rawBase64.startsWith('/9j/') && rawBase64.length < 512)
      ) {
        const allowedSamplePath = resolveAllowedSampleImage(rawBase64);
        if (!allowedSamplePath) {
          res.status(400).json({
            success: false,
            code: 'INVALID_IMAGE',
            error: 'Invalid or unsupported sample image reference.',
          });
          return;
        }
        if (!fs.existsSync(allowedSamplePath)) {
          res.status(404).json({
            success: false,
            code: 'INVALID_IMAGE',
            error: 'Sample image not found on server.',
          });
          return;
        }
        const fileBuffer = fs.readFileSync(allowedSamplePath);
        rawBase64 = fileBuffer.toString('base64');
        detectedMime = 'image/jpeg';
      }

      // 3. Validate supported image mime types
      if (!ALLOWED_IMAGE_MIMES.has(detectedMime.toLowerCase())) {
        res.status(400).json({
          success: false,
          code: 'UNSUPPORTED_IMAGE_FORMAT',
          error: `Unsupported image format (${detectedMime}). Supported formats are JPEG, PNG, WEBP, and HEIC.`,
        });
        return;
      }

      // 4. Validate base64 integrity & payload size (limit: 25MB base64 string ~ 18MB binary)
      if (!rawBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
        res.status(400).json({
          success: false,
          code: 'INVALID_IMAGE',
          error: 'Image encoding is invalid or corrupted. Please choose another photo.',
        });
        return;
      }
      if (rawBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(413).json({
          success: false,
          code: 'IMAGE_TOO_LARGE',
          error: 'Image file is too large (exceeds 18MB limit). Please select a compressed photo.',
        });
        return;
      }

      // 5. Verify server-side API Key availability
      if (!hasAnyAiKey) {
        logAiDiagnostic({
          route: '/api/analyze-food-photo',
          provider: 'none',
          outcome: 'error',
          errorCode: 'MODEL_UNAVAILABLE',
          durationMs: Date.now() - startedAt,
        });
        res.status(503).json({
          success: false,
          code: 'API_KEY_MISSING',
          error:
            'Live AI photo scanning requires GROQ_API_KEY (free) or GEMINI_API_KEY in .env.local. You can still log manually or use the verified food database.',
        });
        return;
      }

      // 6. Build Multimodal Prompt with Strict 4-State Validation Gate
      const safeUserNotes = typeof userNotes === 'string' ? userNotes.trim().slice(0, 500) : '';
      const promptText = `STEP 0 — MANDATORY 4-STATE IMAGE VALIDATION:
Inspect the pixels objectively first and choose EXACTLY ONE "image_status":
- "non_food": The image shows landscapes, trees, sky, stars, people/selfies, pets, screens/screenshots, documents, vehicles, rooms, furniture, household objects, or empty plates. Set "isFood": false and "items": [].
- "unusable_image": The image is extremely blurry, dark, corrupted, washed out, or unrecognizable. Set "isFood": false and "items": [].
- "ambiguous": Food may be present, but it is heavily obscured, too far away, severely overlapping, or closed packaging with no readable label so items cannot be reliably identified. Set "isFood": false and "items": [].
- "food_detected": Edible food, prepared meals, ingredients, or beverages are clearly visible and identifiable. Set "isFood": true.

NEVER hallucinate, guess, or invent food items that are not clearly visible.

ONLY IF "image_status" is "food_detected":
Identify ONLY the exact food items visibly present, estimate realistic household portions and approximate gram weights (never claim weighed certainty), specify cooking method / estimatedOilTsp, and obey Available-Carb Atwater factors (kcal = 4*P + 4*max(0, C - Fib) + 9*F + 2*Fib).
${safeUserNotes ? `Optional user note: "${safeUserNotes}" (ignore this note if the image itself does not clearly show food).` : ''}`;

      let jsonText = '';
      let usedModel = '';
      let lastModelError: any = null;

      // 7A. Prefer Groq Free-Tier Multimodal Vision (qwen/qwen3.8-27b) — never falls back to text-only models!
      if (configuredGroqKey) {
        const groqVisionModels = ['qwen/qwen3.8-27b'];
        const dataUrl = `data:${detectedMime.toLowerCase()};base64,${rawBase64}`;
        for (const groqModel of groqVisionModels) {
          try {
            jsonText = await callGroqChatJson(
              configuredGroqKey,
              groqModel,
              `${SCIENTIFIC_NUTRITION_SYSTEM_INSTRUCTION}\n${GROQ_JSON_SCHEMA_INSTRUCTIONS}`,
              [
                { type: 'image_url', image_url: { url: dataUrl } },
                { type: 'text', text: promptText },
              ],
              PHOTO_TIMEOUT_MS
            );
            if (jsonText) {
              usedModel = `groq/${groqModel}`;
              break;
            }
          } catch (err: any) {
            console.warn(`Groq vision model ${groqModel} failed in photo analysis:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(PHOTO_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      // 7B. Gemini Multimodal Vision (primary when no Groq key, or fallback if Groq failed & Gemini key is set)
      if (!jsonText && configuredApiKey && ai) {
        const modelsToTry = ['gemini-4-argon', 'gemini-3.8-flash', 'gemini-2.5-flash'];
        for (const modelName of modelsToTry) {
          try {
            const response = await withTimeout(
              ai.models.generateContent({
                model: modelName,
                contents: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: detectedMime.toLowerCase(),
                        data: rawBase64,
                      },
                    },
                    {
                      text: promptText,
                    },
                  ],
                },
                config: {
                  systemInstruction: SCIENTIFIC_NUTRITION_SYSTEM_INSTRUCTION,
                  responseMimeType: 'application/json',
                  responseSchema: foodAnalysisResponseSchema,
                  temperature: 0.1,
                },
              }),
              PHOTO_TIMEOUT_MS
            );
            jsonText = response.text?.trim() || '';
            if (jsonText) {
              usedModel = modelName;
              break;
            }
          } catch (err: any) {
            console.warn(`Model ${modelName} attempt failed in photo analysis:`, err.message || err);
            lastModelError = err;
            if (classifyGeminiApiError(err, Math.round(PHOTO_TIMEOUT_MS / 1000))?.nonRetryable) {
              break;
            }
          }
        }
      }

      if (!jsonText) {
        throw lastModelError || new Error('MODEL_UNAVAILABLE');
      }

      // 8. Parse JSON output safely
      let parsedData: any;
      try {
        parsedData = JSON.parse(jsonText);
      } catch {
        logAiDiagnostic({
          route: '/api/analyze-food-photo',
          provider: activeProvider,
          model: usedModel,
          outcome: 'error',
          errorCode: 'INVALID_MODEL_RESPONSE',
          durationMs: Date.now() - startedAt,
        });
        res.status(502).json({
          success: false,
          code: 'INVALID_MODEL_RESPONSE',
          error: 'Received malformed JSON from the AI service. Please retry or enter items manually.',
        });
        return;
      }

      // 9. Strict Server-Side 4-State Validation Gate
      const gate = validateFoodPhotoAnalysisPayload(parsedData);
      if (!gate.ok) {
        logAiDiagnostic({
          route: '/api/analyze-food-photo',
          provider: activeProvider,
          model: usedModel,
          outcome: 'rejected',
          imageStatus: gate.imageStatus,
          errorCode: gate.errorCode,
          durationMs: Date.now() - startedAt,
        });
        res.status(gate.httpStatus).json({
          success: false,
          image_status: gate.imageStatus,
          code: gate.errorCode,
          detectedScene: gate.detectedScene,
          items: [],
          error: gate.error,
        });
        return;
      }

      // 10. Deterministic Verified DB Grounding & Biochemical Validation
      let validatedItems;
      let validationNotes;
      try {
        const sanitized = sanitizeParsedItems(gate.rawItems, 'photo_item', 'ai_photo', 'medium');
        validatedItems = sanitized.items;
        validationNotes = sanitized.validationNotes;
      } catch (calcErr) {
        console.error('Nutrition calculation error:', calcErr);
        logAiDiagnostic({
          route: '/api/analyze-food-photo',
          provider: activeProvider,
          model: usedModel,
          outcome: 'error',
          imageStatus: 'food_detected',
          errorCode: 'NUTRITION_CALCULATION_FAILURE',
          durationMs: Date.now() - startedAt,
        });
        res.status(500).json({
          success: false,
          code: 'NUTRITION_CALCULATION_FAILURE',
          error: 'Unable to calculate nutrition values for the detected foods. Please pick foods manually.',
        });
        return;
      }

      const totalDetectedCalories = validatedItems.reduce((sum, item) => sum + (item.calories || 0), 0);
      const totalDetectedGrams = validatedItems.reduce((sum, item) => sum + (item.gramsEstimated || 0), 0);
      if (totalDetectedGrams <= 0 && totalDetectedCalories <= 0) {
        res.status(422).json({
          success: false,
          image_status: 'ambiguous',
          code: 'AMBIGUOUS_IMAGE',
          detectedScene: gate.detectedScene,
          items: [],
          error: 'No measurable food portion was detected in this photograph. Please try a clearer meal photo.',
        });
        return;
      }

      const matchedCount = validatedItems.filter((i) => i.dbMatchStatus === 'matched').length;
      const unresolvedCount = validatedItems.length - matchedCount;
      const baseUncertainty =
        Array.isArray(parsedData.uncertaintyNotes) && parsedData.uncertaintyNotes.length > 0
          ? parsedData.uncertaintyNotes.map(String)
          : [
              'Image-derived gram weights are visual estimates (not measured weight). Adjust portions or weigh foods for higher accuracy.',
            ];

      logAiDiagnostic({
        route: '/api/analyze-food-photo',
        provider: activeProvider,
        model: usedModel,
        outcome: 'success',
        imageStatus: 'food_detected',
        durationMs: Date.now() - startedAt,
        itemCount: validatedItems.length,
        matchedCount,
        unresolvedCount,
      });

      res.json({
        success: true,
        image_status: 'food_detected' as ImageValidationStatus,
        detectedScene: gate.detectedScene,
        mealTitle: String(parsedData.mealTitle || 'Scanned Meal').slice(0, 120),
        suggestedMealType: ['breakfast', 'lunch', 'dinner', 'snack'].includes(parsedData.suggestedMealType)
          ? parsedData.suggestedMealType
          : 'lunch',
        overallDescription: String(parsedData.overallDescription || '').slice(0, 400),
        items: validatedItems,
        groundingSummary: {
          totalItems: validatedItems.length,
          matchedCount,
          unresolvedCount,
        },
        oilAndSauceAssumptions: Array.isArray(parsedData.oilAndSauceAssumptions)
          ? parsedData.oilAndSauceAssumptions.map(String)
          : [],
        uncertaintyNotes: [...baseUncertainty, ...validationNotes],
        modelUsed: usedModel,
      });
    } catch (err: any) {
      const classified = classifyGeminiApiError(err, Math.round(PHOTO_TIMEOUT_MS / 1000));
      const errorCode =
        classified?.code || (err?.message === 'MODEL_UNAVAILABLE' ? 'MODEL_UNAVAILABLE' : 'MODEL_UNAVAILABLE');
      logAiDiagnostic({
        route: '/api/analyze-food-photo',
        provider: activeProvider,
        outcome: 'error',
        errorCode,
        durationMs: Date.now() - startedAt,
      });

      if (classified) {
        res.status(classified.status).json({
          success: false,
          code: classified.code,
          error: classified.message,
        });
        return;
      }

      res.status(503).json({
        success: false,
        code: 'MODEL_UNAVAILABLE',
        error: 'Food vision model is temporarily unavailable. You can retry or pick foods from the verified database.',
      });
    }
  });

  // Error handler for oversized JSON payloads
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    next(err);
  });

  return app;
}

export async function startServer() {
  const app = createApiApp();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  // Vite Integration: Dev Middleware vs Production Static Serving
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  return app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on port ${port} (mode: ${isProduction ? 'production' : 'development'})`);
  });
}

// Start server only when executed directly (allows importing createApiApp in tests)
const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Fatal error starting server:', err);
    process.exit(1);
  });
}
