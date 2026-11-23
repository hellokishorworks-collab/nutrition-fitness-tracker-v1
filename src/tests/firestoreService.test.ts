import { describe, it, expect } from 'vitest';
import { cleanForFirestore, chunkArray, FIRESTORE_SAFE_BATCH_LIMIT } from '../services/firestoreService';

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
});
