import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildItemEmbeddingText } from './buildItemEmbeddingText.js';
import { cosineSimilarity } from './cosineSimilarity.js';

describe('cosineSimilarity', () => {
  it('returns 1 for identical non-zero vectors', () => {
    const score = cosineSimilarity([1, 2, 3], [1, 2, 3]);
    assert.ok(Math.abs(score - 1) < 1e-12);
  });

  it('returns 0 for orthogonal vectors', () => {
    const score = cosineSimilarity([1, 0, 0], [0, 1, 0]);
    assert.equal(score, 0);
  });

  it('returns -1 for opposite vectors', () => {
    const score = cosineSimilarity([1, -2, 3], [-1, 2, -3]);
    assert.ok(Math.abs(score + 1) < 1e-12);
  });

  it('returns 0 for zero-magnitude vectors (never NaN)', () => {
    assert.equal(cosineSimilarity([0, 0, 0], [1, 2, 3]), 0);
    assert.equal(cosineSimilarity([0, 0], [0, 0]), 0);
  });

  it('throws when vector dimensions differ', () => {
    assert.throws(
      () => cosineSimilarity([1, 2], [1, 2, 3]),
      /dimensions must match/i,
    );
  });

  it('throws on invalid or non-finite vector entries', () => {
    assert.throws(() => cosineSimilarity([], []));
    assert.throws(() => cosineSimilarity([1, Number.NaN], [1, 2]));
    assert.throws(() => cosineSimilarity([1, Infinity], [1, 2]));
    assert.throws(() => cosineSimilarity('not-a-vector', [1, 2]));
  });
});

describe('buildItemEmbeddingText', () => {
  it('combines title, description, category, and AI attributes cleanly without LOST/FOUND labels or secrets', () => {
    const text = buildItemEmbeddingText({
      kind: 'FOUND',
      title: '  Navy   backpack ',
      description: 'Dark blue college bag with silver buckle.',
      category: 'Bags & Wallets',
      privateDetail: 'SECRET_STICKER_9911',
      aiAttributes: {
        itemType: 'Backpack',
        category: 'Bags & Wallets',
        color: ['Navy blue', 'navy blue'],
        brand: null,
        specialMarks: ['Silver buckle'],
        description: 'A dark blue backpack with front storage compartment.',
      },
    });

    assert.ok(text.includes('Title: Navy backpack.'));
    assert.ok(text.includes('AI item type: Backpack.'));
    assert.ok(text.includes('AI color: Navy blue.'));
    assert.ok(!text.includes('Navy blue, navy blue'));
    assert.ok(!text.includes('FOUND'));
    assert.ok(!text.includes('LOST'));
    assert.ok(!text.includes('SECRET_STICKER_9911'));
  });

  it('falls back gracefully when AI analysis is missing', () => {
    const text = buildItemEmbeddingText({
      title: 'Black wallet',
      description: 'Leather bifold wallet.',
      category: 'Bags & Wallets',
      aiAttributes: null,
    });

    assert.ok(text.includes('Title: Black wallet.'));
    assert.ok(text.includes('User description: Leather bifold wallet.'));
    assert.ok(text.includes('Category: Bags & Wallets.'));
  });
});
