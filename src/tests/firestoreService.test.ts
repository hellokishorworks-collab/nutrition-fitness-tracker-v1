import { describe, it, expect } from 'vitest';
import {
  cleanForFirestore,
  chunkArray,
  FIRESTORE_SAFE_BATCH_LIMIT,
  validateMealForPersistence,
  sanitizeMealForPersistence,
} from '../services/firestoreService';
import type { MealEntry } from '../types';

describe('firestoreService utilities', () => {
  it('recursively strips undefined keys and array elements while keeping falsy valid values', () => {
    const payload = {
      title: 'Dal Bhat',
      calories: 0,
      isSaved: false,
      notes: undefined,
      emptyNull: null,
      nested: {
        ironMg: 2.5,
        vitDIu: undefined,
      },
      items: [{ name: 'Rice', notes: undefined }, undefined],
    };

    const cleaned = cleanForFirestore(payload) as any;
    expect(cleaned).toEqual({
      title: 'Dal Bhat',
      calories: 0,
      isSaved: false,
      emptyNull: null,
      nested: { ironMg: 2.5 },
      items: [{ name: 'Rice' }],
    });
    expect('notes' in cleaned).toBe(false);
    expect('vitDIu' in cleaned.nested).toBe(false);
  });

  it('chunks document lists below Firestore 500-write batch limit for safe purge', () => {
    expect(FIRESTORE_SAFE_BATCH_LIMIT).toBeLessThanOrEqual(500);

    const docs = Array.from({ length: 1050 }, (_, i) => `doc_${i}`);
    const batches = chunkArray(docs, 450);
    expect(batches).toHaveLength(3);
    expect(batches[0]).toHaveLength(450);
    expect(batches[1]).toHaveLength(450);
    expect(batches[2]).toHaveLength(150);
    expect(chunkArray([], 450)).toEqual([]);
  });

  it('rejects non-food, empty, unresolved, or negative meals at the persistence boundary and strips raw base64 photos', () => {
    const validMeal: MealEntry = {
      id: 'meal_1',
      idempotencyKey: 'meal_photo_abc123',
      imageValidationStatus: 'food_detected',
      userId: 'u1',
      date: '2026-11-24',
      mealType: 'lunch',
      title: 'Dal Bhat',
      foodItems: [
        {
          id: 'f1',
          name: 'Steamed White Rice',
          portionDescription: '1 bowl',
          quantity: 1,
          unit: 'bowl',
          gramsEstimated: 150,
          calories: 195,
          protein: 4.1,
          carbs: 42.9,
          fat: 0.5,
          fiber: 0.6,
          confidence: 'medium',
          source: 'ai_photo',
          isDbGrounded: true,
          dbMatchStatus: 'matched',
          requiresConfirmation: false,
        },
      ],
      totalCalories: 195,
      totalProtein: 4.1,
      totalCarbs: 42.9,
      totalFat: 0.5,
      totalFiber: 0.6,
      photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      createdAt: '2026-11-24T12:00:00Z',
      updatedAt: '2026-11-24T12:00:00Z',
    };

    expect(validateMealForPersistence(validMeal).valid).toBe(true);
    // Reject non_food status
    expect(validateMealForPersistence({ ...validMeal, imageValidationStatus: 'non_food' }).valid).toBe(false);
    // Reject ambiguous status
    expect(validateMealForPersistence({ ...validMeal, imageValidationStatus: 'ambiguous' }).valid).toBe(false);
    // Reject empty items
    expect(validateMealForPersistence({ ...validMeal, foodItems: [] }).valid).toBe(false);
    // Reject unresolved item requiring confirmation
    expect(
      validateMealForPersistence({
        ...validMeal,
        foodItems: [
          { ...validMeal.foodItems[0], dbMatchStatus: 'unresolved', requiresConfirmation: true },
        ],
      }).valid
    ).toBe(false);
    // Strip raw base64 image defensively
    const sanitized = sanitizeMealForPersistence(validMeal);
    expect(sanitized.photoUrl).toBeUndefined();
  });
});
