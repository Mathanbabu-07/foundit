const isValidVector = (vector) =>
  Array.isArray(vector) &&
  vector.length > 0 &&
  vector.every((value) => typeof value === 'number' && Number.isFinite(value));

/**
 * Compute cosine similarity between two equal-length numerical vectors.
 * Returns a finite score normalized to [-1, 1] (0 for zero-magnitude vectors).
 */
export const cosineSimilarity = (vectorA, vectorB) => {
  if (!isValidVector(vectorA) || !isValidVector(vectorB)) {
    throw new Error('Both inputs must be non-empty arrays of finite numbers.');
  }

  if (vectorA.length !== vectorB.length) {
    throw new Error(
      `Vector dimensions must match (received ${vectorA.length} and ${vectorB.length}).`,
    );
  }

  let dotProduct = 0;
  let magnitudeASq = 0;
  let magnitudeBSq = 0;

  for (let i = 0; i < vectorA.length; i += 1) {
    const a = vectorA[i];
    const b = vectorB[i];
    dotProduct += a * b;
    magnitudeASq += a * a;
    magnitudeBSq += b * b;
  }

  if (magnitudeASq === 0 || magnitudeBSq === 0) {
    return 0;
  }

  const denominator = Math.sqrt(magnitudeASq) * Math.sqrt(magnitudeBSq);
  if (!Number.isFinite(denominator) || denominator === 0) {
    return 0;
  }

  const rawScore = dotProduct / denominator;
  if (!Number.isFinite(rawScore)) {
    return 0;
  }

  return Math.max(-1, Math.min(1, rawScore));
};
