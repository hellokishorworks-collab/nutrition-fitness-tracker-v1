import { describe, it, expect, afterEach } from 'vitest';
import type { Server } from 'http';
import {
  createApiApp,
  resolveAllowedSampleImage,
  type AiClientLike,
} from '../../server';

let activeServer: Server | null = null;

async function startTestServer(options: Parameters<typeof createApiApp>[0] = {}): Promise<string> {
  const app = createApiApp(options);
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      activeServer = server;
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        resolve(`http://127.0.0.1:${addr.port}`);
      }
    });
  });
}

afterEach(async () => {
  if (activeServer) {
    await new Promise<void>((resolve) => activeServer!.close(() => resolve()));
    activeServer = null;
  }
});

describe('resolveAllowedSampleImage (path traversal guard)', () => {
  it('allows only explicitly allowlisted built-in sample image paths', () => {
    expect(resolveAllowedSampleImage('/src/assets/images/dal_bhat_thali_1791957181433.jpg')).toBeTruthy();
    expect(resolveAllowedSampleImage('src/assets/images/breakfast_eggs_chiya_1791957182360.jpg')).toBeTruthy();
  });

  it('rejects path traversal attempts and unlisted files', () => {
    expect(resolveAllowedSampleImage('/src/assets/images/../../../.env')).toBeNull();
    expect(resolveAllowedSampleImage('/src/assets/images/../../package.json')).toBeNull();
    expect(resolveAllowedSampleImage('/src/assets/images/nested/file.jpg')).toBeNull();
    expect(resolveAllowedSampleImage('/src/assets/images/unknown.jpg')).toBeNull();
    expect(resolveAllowedSampleImage('/etc/passwd')).toBeNull();
    expect(resolveAllowedSampleImage('src/assets/images/dal_bhat_thali_1791957181433.jpg\0.png')).toBeNull();
  });
});

describe('Express API routes', () => {
  it('serves /api/health and /api/service-usage with security headers', async () => {
    const baseUrl = await startTestServer({ apiKey: 'test-key', maxRequestsPerWindow: 20 });

    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(healthRes.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    const healthJson = await healthRes.json();
    expect(healthJson).toMatchObject({ status: 'ok', hasApiKey: true });

    const usageRes = await fetch(`${baseUrl}/api/service-usage`);
    expect(usageRes.status).toBe(200);
    const usageJson = await usageRes.json();
    expect(usageJson.rateLimit).toMatchObject({ maxRequests: 20, remaining: 20 });
    expect(usageJson.privacy.dataRetentionPolicy).toBe('zero-storage-ephemeral');
  });

  it('blocks cross-origin POST requests with HTTP 403', async () => {
    const baseUrl = await startTestServer({ apiKey: 'test-key' });
    const res = await fetch(`${baseUrl}/api/calculate-nutrition-ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example.com',
      },
      body: JSON.stringify({ text: '2 rotis' }),
    });
    expect(res.status).toBe(403);
  });

  it('rejects path traversal and unsupported MIME types on /api/analyze-food-photo', async () => {
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => ({ text: '{}' }),
      },
    };
    const baseUrl = await startTestServer({ apiKey: 'test-key', aiClient: mockAi });

    const traversalRes = await fetch(`${baseUrl}/api/analyze-food-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: '/src/assets/images/../../../package.json' }),
    });
    expect(traversalRes.status).toBe(400);

    const badMimeRes = await fetch(`${baseUrl}/api/analyze-food-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }),
    });
    expect(badMimeRes.status).toBe(400);
  });

  it('reports actual fallback modelUsed, grounds verified staples deterministically, and clamps/reconciles custom AI items', async () => {
    let callCount = 0;
    const mockAi: AiClientLike = {
      models: {
        generateContent: async ({ model }) => {
          callCount++;
          if (model === 'gemini-4-argon') {
            throw new Error('primary model temporarily unavailable');
          }
          return {
            text: JSON.stringify({
              image_status: 'food_detected',
              isFood: true,
              detectedScene: 'Bowl of steamed white rice and a custom dragonfruit bowl',
              mealTitle: 'Dal Bhat & Fusion Bowl',
              suggestedMealType: 'lunch',
              overallDescription: 'Steamed white rice and a custom bowl',
              items: [
                {
                  name: 'White Rice',
                  portionDescription: '1 bowl (150g)',
                  quantity: 1,
                  unit: 'bowl',
                  gramsEstimated: 150,
                  calories: 400, // inflated AI calorie guess — should be grounded to USDA white rice
                  protein: 9,
                  carbs: 60,
                  fat: 5,
                  fiber: 1,
                  confidence: 'high',
                  preparationAssumption: 'Steamed plain',
                  estimatedOilTsp: 0,
                },
                {
                  name: 'Artisanal Dragonfruit Fusion Bowl',
                  portionDescription: '1 bowl (100g)',
                  quantity: 1,
                  unit: 'bowl',
                  gramsEstimated: 100,
                  calories: 999, // wildly off Atwater & > 900 kcal/100g
                  protein: 5,
                  carbs: 20,
                  fat: -2, // negative value must be clamped to 0
                  fiber: 4,
                  confidence: 'high',
                  preparationAssumption: 'Fresh bowl',
                },
              ],
              oilAndSauceAssumptions: [],
              uncertaintyNotes: [],
            }),
          };
        },
      },
    };

    const baseUrl = await startTestServer({ apiKey: 'test-key', aiClient: mockAi });
    const res = await fetch(`${baseUrl}/api/analyze-food-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }),
    });

    expect(res.status).toBe(200);
    expect(callCount).toBe(2);
    const body = await res.json();
    expect(body.modelUsed).toBe('gemini-3.8-flash');
    // Item 0: White Rice grounded deterministically to verified DB
    expect(body.items[0].isDbGrounded).toBe(true);
    expect(body.items[0].matchedDatabaseId).toBe('db_rice');
    expect(body.items[0].calories).toBeLessThan(210);
    // Item 1: Custom dish negative fat clamped to 0, reconciled to Atwater, flagged unresolved, and stripped of unverified micronutrients
    expect(body.items[1].isDbGrounded).toBe(false);
    expect(body.items[1].dbMatchStatus).toBe('unresolved');
    expect(body.items[1].requiresConfirmation).toBe(true);
    expect(body.items[1].micronutrients).toBeUndefined();
    expect(body.items[1].fat).toBe(0);
    expect(body.items[1].calories).toBe(92);
    expect(body.groundingSummary).toEqual({ totalItems: 2, matchedCount: 1, unresolvedCount: 1 });
    expect(body.uncertaintyNotes.some((n: string) => n.includes('reconciled calories'))).toBe(true);
  });

  it('validates audio MIME types and enforces rate limits across AI routes', async () => {
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => ({ text: 'two rotis and dal' }),
      },
    };
    const baseUrl = await startTestServer({
      apiKey: 'test-key',
      aiClient: mockAi,
      maxRequestsPerWindow: 2,
    });

    const badAudio = await fetch(`${baseUrl}/api/transcribe-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ audio: 'data:text/plain;base64,SGVsbG8=' }),
    });
    expect(badAudio.status).toBe(400);

    const okAudio = await fetch(`${baseUrl}/api/transcribe-voice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audio: 'data:audio/webm;codecs=opus;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwH/////////',
      }),
    });
    expect(okAudio.status).toBe(200);
    const okJson = await okAudio.json();
    expect(okJson.text).toBe('two rotis and dal');
    expect(okJson.modelUsed).toBe('gemini-3.5-transcribe');

    // 3rd request from same IP should hit rate limit (even with spoofed X-Forwarded-For)
    const rateLimited = await fetch(`${baseUrl}/api/transcribe-voice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify({ audio: 'data:audio/webm;base64,GkXf' }),
    });
    expect(rateLimited.status).toBe(429);
  });

  it('returns HTTP 504 when AI call exceeds timeout', async () => {
    const slowAi: AiClientLike = {
      models: {
        generateContent: () => new Promise(() => {}), // never resolves
      },
    };
    const baseUrl = await startTestServer({
      apiKey: 'test-key',
      aiClient: slowAi,
      textTimeoutMs: 40,
    });

    const res = await fetch(`${baseUrl}/api/calculate-nutrition-ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Dal bhat tarkari' }),
    });
    expect(res.status).toBe(504);
  });

  it('short-circuits and returns HTTP 403 BILLING_REQUIRED when Gemini rejects free-tier access', async () => {
    let calls = 0;
    const billingAi: AiClientLike = {
      models: {
        generateContent: async () => {
          calls++;
          throw new Error(
            '{"error":{"code":403,"message":"The Gemini API free tier is not available for this project. To use the Gemini API, please set up billing."}}'
          );
        },
      },
    };
    const baseUrl = await startTestServer({ apiKey: 'test-key', aiClient: billingAi });

    const res = await fetch(`${baseUrl}/api/analyze-food-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }),
    });
    expect(res.status).toBe(403);
    expect(calls).toBe(1);
    const body = await res.json();
    expect(body.code).toBe('BILLING_REQUIRED');
  });

  it('rejects non-food photos with HTTP 422 NOT_FOOD_IMAGE instead of hallucinating calories', async () => {
    const nonFoodAi: AiClientLike = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            isFood: false,
            detectedScene: 'Autumn trees under a starry night sky',
            nonFoodReason: 'This image shows trees and a starry night sky, not food or beverages.',
            mealTitle: '',
            suggestedMealType: 'snack',
            overallDescription: 'Night sky with trees',
            items: [],
            oilAndSauceAssumptions: [],
            uncertaintyNotes: [],
          }),
        }),
      },
    };
    const baseUrl = await startTestServer({ apiKey: 'test-key', aiClient: nonFoodAi });

    const res = await fetch(`${baseUrl}/api/analyze-food-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }),
    });
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.code).toBe('NOT_FOOD_IMAGE');
    expect(body.items).toEqual([]);
    expect(body.error).toContain('trees');
  });

  it('handles ambiguous, unusable_image, contradictory flags, and missing classification strictly', async () => {
    const scenarios = [
      {
        payload: {
          image_status: 'ambiguous',
          isFood: false,
          detectedScene: 'Closed takeout box with no visible food',
          items: [],
        },
        expectedStatus: 422,
        expectedCode: 'AMBIGUOUS_IMAGE',
      },
      {
        payload: {
          image_status: 'unusable_image',
          isFood: false,
          detectedScene: 'Severely motion-blurred dark frame',
          items: [],
        },
        expectedStatus: 422,
        expectedCode: 'UNUSABLE_IMAGE',
      },
      {
        // Contradiction: isFood=false with image_status=food_detected and fabricated items
        payload: {
          image_status: 'food_detected',
          isFood: false,
          detectedScene: 'Empty table',
          items: [{ name: 'White Rice', gramsEstimated: 150, calories: 195, protein: 4, carbs: 43, fat: 0.5, fiber: 0.6 }],
        },
        expectedStatus: 422,
        expectedCode: 'NOT_FOOD_IMAGE',
      },
      {
        // Contradiction: isFood=true while image_status=non_food
        payload: {
          image_status: 'non_food',
          isFood: true,
          detectedScene: 'Cat sleeping on sofa',
          items: [{ name: 'Rice', gramsEstimated: 100, calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 }],
        },
        expectedStatus: 422,
        expectedCode: 'NOT_FOOD_IMAGE',
      },
      {
        // Missing classification completely (no image_status and no isFood)
        payload: {
          mealTitle: 'Mystery Plate',
          items: [{ name: 'White Rice', gramsEstimated: 150, calories: 195, protein: 4, carbs: 43, fat: 0.5, fiber: 0.6 }],
        },
        expectedStatus: 502,
        expectedCode: 'INVALID_MODEL_RESPONSE',
      },
    ];

    for (const sc of scenarios) {
      const mockAi: AiClientLike = {
        models: { generateContent: async () => ({ text: JSON.stringify(sc.payload) }) },
      };
      const baseUrl = await startTestServer({ apiKey: 'test-key', aiClient: mockAi });
      const res = await fetch(`${baseUrl}/api/analyze-food-photo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }),
      });
      expect(res.status).toBe(sc.expectedStatus);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.code).toBe(sc.expectedCode);
      expect(body.items ?? []).toEqual([]);
      // Clean up server before next iteration
      await new Promise<void>((resolve) => activeServer!.close(() => resolve()));
      activeServer = null;
    }
  });
});
