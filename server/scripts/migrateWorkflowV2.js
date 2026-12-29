import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Claim from '../src/models/Claim.js';

/**
 * Safe idempotent migration for workflow v2:
 * - Drops legacy unique index on (matchId, claimantId) if present so direct claims
 *   with matchId=null are allowed.
 * - Backfills default claimType/claimStatus on legacy Claim documents.
 * - Ensures current Mongoose indexes exist cleanly.
 */
const run = async () => {
  await connectDB();
  const db = mongoose.connection.db;

  try {
    const indexes = await db.collection('claims').indexes();
    const legacy = indexes.find((idx) => idx.name === 'matchId_1_claimantId_1');
    if (legacy) {
      await db.collection('claims').dropIndex('matchId_1_claimantId_1');
      console.log('Dropped legacy index matchId_1_claimantId_1');
    }
  } catch (err) {
    if (err?.codeName !== 'NamespaceNotFound') {
      console.warn('Index inspection note:', err.message);
    }
  }

  // Normalize existing legacy Claim records without losing data
  const legacyClaims = await Claim.find({
    $or: [{ claimStatus: { $exists: false } }, { claimType: { $exists: false } }],
  });

  let migrated = 0;
  for (const claim of legacyClaims) {
    if (!claim.claimType) {
      claim.claimType = claim.lostItemId ? 'MATCH_LINKED' : 'DIRECT';
    }
    if (!claim.claimStatus) {
      if (claim.verificationStatus === 'PASSED') {
        claim.claimStatus = 'FINAL_APPROVED';
      } else if (claim.verificationStatus === 'MANUAL_REVIEW') {
        claim.claimStatus = 'MANUAL_REVIEW';
      } else if (claim.verificationStatus === 'LOCKED') {
        claim.claimStatus = 'REJECTED';
      } else {
        claim.claimStatus = 'QUESTION_PENDING';
      }
    }
    await claim.save();
    migrated += 1;
  }

  await Claim.syncIndexes();
  console.log(`Migration complete. Normalized ${migrated} legacy claim records.`);
  await disconnectDB();
};

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
