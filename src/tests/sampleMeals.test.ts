import { describe, it, expect } from 'vitest';
import {
  SAMPLE_MEAL_PHOTOS,
  findSampleMealAsset,
  resolveApiImagePayload,
  buildSampleDemoBreakdown,
} from '../data/sampleMeals';

describe('Sample meal assets & local demo breakdown fallback', () => {
  it('exposes bundled sample meals with allowlisted server paths', () => {
    expect(SAMPLE_MEAL_PHOTOS.length).toBe(2);
    for (const sample of SAMPLE_MEAL_PHOTOS) {
      expect(sample.serverPath.startsWith('/src/assets/images/')).toBe(true);
      expect(sample.previewUrl.length).toBeGreaterThan(0);
      expect(findSampleMealAsset(sample.serverPath)?.id).toBe(sample.id);
      expect(resolveApiImagePayload(sample.previewUrl)).toBe(sample.serverPath);
    }
  });

  it('generates verified-DB demo breakdowns for both sample plates', () => {
    for (const sample of SAMPLE_MEAL_PHOTOS) {
      const demo = buildSampleDemoBreakdown(sample);
      expect(demo.items.length).toBeGreaterThanOrEqual(3);
      for (const item of demo.items) {
        expect(item.calories).toBeGreaterThan(0);
        expect(item.source).toBe('verified_db');
        expect(item.isDbGrounded).toBe(true);
      }
    }
  });
});
