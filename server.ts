import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Gemini client with User-Agent header for AI Studio Build
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// JSON Schema for structured food photo analysis
const foodAnalysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    mealTitle: {
      type: Type.STRING,
      description: 'Concise descriptive name for the overall meal (e.g., Traditional Dal Bhat Tarkari, Steamed Chicken Momo Platter, Oatmeal with Fresh Fruit).',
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
          micronutrients: {
            type: Type.OBJECT,
            properties: {
              ironMg: { type: Type.NUMBER, description: 'Iron in milligrams' },
              calciumMg: { type: Type.NUMBER, description: 'Calcium in milligrams' },
              potassiumMg: { type: Type.NUMBER, description: 'Potassium in milligrams' },
              sodiumMg: { type: Type.NUMBER, description: 'Sodium in milligrams' },
              vitCMg: { type: Type.NUMBER, description: 'Vitamin C in milligrams' },
              vitB12Mcg: { type: Type.NUMBER, description: 'Vitamin B12 in micrograms' },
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

async function startServer() {
  const app = express();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  // In-memory rate limiting and cost controls (Max 20 AI analyses per 15-minute rolling window per client)
  interface RateLimitRecord {
    timestamps: number[];
  }
  const rateLimitMap = new Map<string, RateLimitRecord>();
  const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
  const MAX_REQUESTS_PER_WINDOW = 20;

  function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetMs: number } {
    const now = Date.now();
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

  // Body parser with 30MB limit (accommodates high-res photos and audio clips)
  app.use(express.json({ limit: '30mb' }));
  app.use(express.urlencoded({ extended: true, limit: '30mb' }));

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'Kio Health Food AI Engine',
      hasApiKey: !!process.env.GEMINI_API_KEY,
    });
  });

  // Service Usage and Privacy Monitoring Endpoint
  app.get('/api/service-usage', (req: Request, res: Response) => {
    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || '127.0.0.1';
    const now = Date.now();
    const record = rateLimitMap.get(clientIp);
    const activeTimestamps = record ? record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS) : [];
    const remaining = Math.max(0, MAX_REQUESTS_PER_WINDOW - activeTimestamps.length);

    res.json({
      rateLimit: {
        maxRequests: MAX_REQUESTS_PER_WINDOW,
        windowMinutes: 15,
        usedInWindow: activeTimestamps.length,
        remaining,
      },
      privacy: {
        dataRetentionPolicy: 'zero-storage-ephemeral',
        photoStoredOnDisk: false,
        photoStoredInCloudBucket: false,
        retentionDurationSeconds: 0,
        geminiDataSent: ['image/jpeg base64', 'optional user text notes'],
      },
      costControls: {
        clientCompressionRecommended: true,
        maxUploadBytes: 4 * 1024 * 1024,
        aiModel: 'gemini-3.8-flash',
        freeFallbackAvailable: 'Manual text/search logging incurs zero AI quota',
      },
    });
  });

  // Voice Audio Transcription API Endpoint (Gemini Audio Fallback)
  app.post('/api/transcribe-voice', async (req: Request, res: Response) => {
    try {
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || '127.0.0.1';
      const rateCheck = checkRateLimit(clientIp);
      res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
      res.setHeader('X-RateLimit-Remaining', String(rateCheck.remaining));

      if (!rateCheck.allowed) {
        res.status(429).json({
          error: `Rate limit reached. Please retry in ${Math.ceil(rateCheck.resetMs / 60000)} minutes.`,
        });
        return;
      }

      const { audio, mimeType } = req.body;
      if (!audio || typeof audio !== 'string') {
        res.status(400).json({ error: 'Audio data is required for transcription.' });
        return;
      }

      let rawBase64 = audio;
      let detectedMime = mimeType || 'audio/webm';
      if (audio.startsWith('data:')) {
        const matches = audio.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          detectedMime = matches[1];
          rawBase64 = matches[2];
        }
      }

      // Sanitize mime type: e.g. "audio/webm;codecs=opus" -> "audio/webm"
      detectedMime = detectedMime.split(';')[0].trim().toLowerCase();
      if (!detectedMime || detectedMime === 'application/octet-stream') {
        detectedMime = 'audio/webm';
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'Gemini API key is not configured.' });
        return;
      }

      // Valid audio transcription models per gemini-api guidelines
      const modelsToTry = ['gemini-3.5-transcribe', 'gemini-3.8-flash'];
      let transcriptText = '';

      for (const modelName of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              {
                inlineData: {
                  mimeType: detectedMime,
                  data: rawBase64,
                },
              },
              {
                text: 'Transcribe this spoken food log audio into clear, natural plain text. The user is speaking what they ate or drank (which may include Nepali or South Asian food terms such as Dal Bhat, Tarkari, Roti, Momo, Chiya, Chowmein, Chiura, Bhatmas, etc.). Output only the clean transcribed spoken words without commentary, quotes, or markdown formatting.',
              },
            ],
          });
          transcriptText = response.text?.trim() || '';
          if (transcriptText) break;
        } catch (err: any) {
          console.warn(`Voice transcription error with ${modelName}:`, err.message || err);
        }
      }

      if (!transcriptText) {
        res.status(500).json({ error: 'Could not transcribe speech. Please try speaking again or use text entry.' });
        return;
      }

      res.json({ success: true, text: transcriptText });
    } catch (err: any) {
      console.error('Audio transcription endpoint error:', err);
      res.status(500).json({ error: 'Internal server error processing audio transcription.' });
    }
  });

  // Food Photo Analysis API Endpoint
  app.post('/api/analyze-food-photo', async (req: Request, res: Response) => {
    try {
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || '127.0.0.1';

      // 0. Enforce Rate Limiting & Cost Controls
      const rateCheck = checkRateLimit(clientIp);
      res.setHeader('X-RateLimit-Limit', String(MAX_REQUESTS_PER_WINDOW));
      res.setHeader('X-RateLimit-Remaining', String(rateCheck.remaining));

      if (!rateCheck.allowed) {
        res.status(429).json({
          error: `AI analysis rate limit reached (${MAX_REQUESTS_PER_WINDOW} analyses per 15 min). Please retry in ${Math.ceil(rateCheck.resetMs / 60000)} minutes, or use manual food logging.`,
        });
        return;
      }

      const { image, mimeType, userNotes } = req.body;

      // 1. Validate payload presence
      if (!image || typeof image !== 'string') {
        res.status(400).json({
          error: 'Image data is required. Please capture or select a valid food photo.',
        });
        return;
      }

      // 2. Extract base64 and mime type
      let rawBase64 = image;
      let detectedMime = mimeType || 'image/jpeg';

      if (image.startsWith('/src/assets/images/') || image.startsWith('src/assets/images/')) {
        const cleanPath = path.resolve(__dirname, image.startsWith('/') ? image.slice(1) : image);
        if (fs.existsSync(cleanPath)) {
          const fileBuffer = fs.readFileSync(cleanPath);
          rawBase64 = fileBuffer.toString('base64');
          detectedMime = 'image/jpeg';
        } else {
          res.status(404).json({
            error: 'Sample image not found on server.',
          });
          return;
        }
      } else if (image.startsWith('data:')) {
        const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
        if (matches) {
          detectedMime = matches[1];
          rawBase64 = matches[2];
        } else {
          res.status(400).json({
            error: 'Malformed data URL format for image.',
          });
          return;
        }
      }

      // 3. Validate supported image mime types
      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
      if (!allowedMimes.includes(detectedMime.toLowerCase())) {
        res.status(400).json({
          error: `Unsupported image format (${detectedMime}). Supported formats are JPEG, PNG, WEBP, and HEIC.`,
        });
        return;
      }

      // 4. Validate payload size (limit: 25MB base64 string ~ 18MB binary)
      if (rawBase64.length > 25 * 1024 * 1024) {
        res.status(413).json({
          error: 'Image file is too large (exceeds 18MB limit). Please select a compressed photo.',
        });
        return;
      }

      // 5. Verify server-side API Key availability
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Gemini API is not configured on the server. Please check GEMINI_API_KEY in the Secrets configuration.',
        });
        return;
      }

      // 6. Build Multimodal Prompt for Gemini
      const systemInstruction = `You are an expert nutritional analyst specializing in South Asian and global home-cooked cuisine (including Nepali dishes such as Dal Bhat Tarkari, Roti, Chicken Curry, Momo, Kwati, Chiura, Bhatmas, Saag, Chana, Rajma, Soya Chunks, Sel Roti, and Chiya).
Your task is to analyze food photographs carefully and produce realistic, unpadded nutritional estimates.
Key rules:
1. Break down composite plates (like a Thali) into individual dishes/ingredients rather than grouping them into a single blob.
2. Estimate portions in both customary units (e.g. katori, plate, bowl, pieces) and realistic gram weights.
3. Be transparent about hidden cooking fats: unless obvious otherwise, assume South Asian home curries and lentils use customary tempering oil (0.5 to 1.5 teaspoons oil/ghee per portion).
4. Explicitly state uncertainty: photographs cannot reveal exact mass, hidden sugars, salt, or sauce thickness. Remind the user to inspect and correct estimates.
5. Provide micronutrients (Iron, Calcium, Potassium, Sodium, Vitamin C, Vitamin B12) where reasonably inferable from food composition data.
6. Return purely valid structured JSON matching the provided schema.`;

      const promptText = `Analyze this food photograph. Identify all distinct food items, estimate portions and weights, calculate calories and macronutrients (protein, carbs, fat, fiber), identify likely ingredients, note cooking assumptions, and list uncertainties.
${userNotes ? `Additional user notes: "${userNotes}"` : ''}`;

      // 7. Call Gemini with resilience across valid flash models
      const modelsToTry = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];
      let jsonText = '';
      let lastModelError: any = null;

      for (const modelName of modelsToTry) {
        try {
          const timeoutMs = 25000;
          const apiPromise = ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: detectedMime,
                    data: rawBase64,
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: foodAnalysisResponseSchema,
              temperature: 0.2, // Low temperature for factual consistency
            },
          });

          const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), timeoutMs);
          });

          const response = await Promise.race([apiPromise, timeoutPromise]);
          jsonText = response.text?.trim() || '';
          if (jsonText) {
            break; // Succeeded
          }
        } catch (err: any) {
          console.warn(`Model ${modelName} attempt encounter:`, err.message || err);
          lastModelError = err;
        }
      }

      if (!jsonText) {
        throw lastModelError || new Error('All AI model candidate attempts failed to produce valid output.');
      }

      // 8. Parse and validate output against expected schema
      let parsedData;
      try {
        parsedData = JSON.parse(jsonText);
      } catch (parseErr) {
        console.error('Failed to parse Gemini JSON output:', jsonText);
        res.status(502).json({
          error: 'Received malformed JSON from the AI service. Please retry or enter items manually.',
        });
        return;
      }

      // 9. Schema validation checks
      if (!parsedData.mealTitle || !Array.isArray(parsedData.items) || parsedData.items.length === 0) {
        res.status(502).json({
          error: 'AI analysis could not identify distinct food items in this photograph. Please try another angle or enter manually.',
        });
        return;
      }

      // Ensure every item has numeric values and clean IDs
      const validatedItems = parsedData.items.map((item: any, idx: number) => ({
        id: `photo_item_${Date.now().toString(36)}_${idx}`,
        name: String(item.name || 'Estimated Food'),
        portionDescription: String(item.portionDescription || '1 standard portion'),
        quantity: typeof item.quantity === 'number' && item.quantity > 0 ? item.quantity : 1,
        unit: String(item.unit || 'portion'),
        gramsEstimated: typeof item.gramsEstimated === 'number' ? Math.round(item.gramsEstimated) : 100,
        calories: typeof item.calories === 'number' ? Math.round(item.calories) : 100,
        protein: typeof item.protein === 'number' ? Math.round(item.protein * 10) / 10 : 0,
        carbs: typeof item.carbs === 'number' ? Math.round(item.carbs * 10) / 10 : 0,
        fat: typeof item.fat === 'number' ? Math.round(item.fat * 10) / 10 : 0,
        fiber: typeof item.fiber === 'number' ? Math.round(item.fiber * 10) / 10 : 0,
        confidence: ['high', 'medium', 'estimated'].includes(item.confidence) ? item.confidence : 'medium',
        source: 'ai_photo',
        likelyIngredients: Array.isArray(item.likelyIngredients) ? item.likelyIngredients : [],
        preparationAssumption: String(item.preparationAssumption || 'Customary home preparation assumed.'),
        micronutrients: item.micronutrients && typeof item.micronutrients === 'object' ? {
          ironMg: typeof item.micronutrients.ironMg === 'number' ? Math.round(item.micronutrients.ironMg * 10) / 10 : undefined,
          calciumMg: typeof item.micronutrients.calciumMg === 'number' ? Math.round(item.micronutrients.calciumMg) : undefined,
          potassiumMg: typeof item.micronutrients.potassiumMg === 'number' ? Math.round(item.micronutrients.potassiumMg) : undefined,
          sodiumMg: typeof item.micronutrients.sodiumMg === 'number' ? Math.round(item.micronutrients.sodiumMg) : undefined,
          vitCMg: typeof item.micronutrients.vitCMg === 'number' ? Math.round(item.micronutrients.vitCMg) : undefined,
          vitB12Mcg: typeof item.micronutrients.vitB12Mcg === 'number' ? Math.round(item.micronutrients.vitB12Mcg * 10) / 10 : undefined,
        } : undefined,
        notes: item.preparationAssumption,
      }));

      // Return clean, validated structured response
      res.json({
        success: true,
        mealTitle: parsedData.mealTitle,
        suggestedMealType: ['breakfast', 'lunch', 'dinner', 'snack'].includes(parsedData.suggestedMealType)
          ? parsedData.suggestedMealType
          : 'lunch',
        overallDescription: parsedData.overallDescription || '',
        items: validatedItems,
        oilAndSauceAssumptions: Array.isArray(parsedData.oilAndSauceAssumptions) ? parsedData.oilAndSauceAssumptions : [],
        uncertaintyNotes: Array.isArray(parsedData.uncertaintyNotes) ? parsedData.uncertaintyNotes : [
          'Photographs cannot detect invisible cooking oil, salt, or exact dish depth. Please adjust portions as needed.',
        ],
      });
    } catch (err: any) {
      console.error('Food photo analysis error:', err);

      if (err.message === 'REQUEST_TIMEOUT') {
        res.status(504).json({
          error: 'AI analysis timed out after 25 seconds. Please try again with a smaller image or use manual entry.',
        });
        return;
      }

      // Check for rate limits (429) or quota exhaustion
      const errMsg = err?.message || String(err);
      if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini AI service rate limit reached. Please wait a moment and try again, or use manual food entry.',
        });
        return;
      }

      res.status(500).json({
        error: 'Unable to analyze food photograph due to a temporary server error. You can enter your meal manually.',
      });
    }
  });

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

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on port ${port} (mode: ${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting server:', err);
  process.exit(1);
});
