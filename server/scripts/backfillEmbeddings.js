import { connectDB, disconnectDB } from '../src/config/db.js';
import { backfillEmbeddings } from '../src/services/matchingService.js';

const args = process.argv.slice(2);
const force = args.includes('--force');

const run = async () => {
  try {
    await connectDB();
    console.log(`Starting embedding backfill (force=${force})...`);
    const summary = await backfillEmbeddings({
      batchSize: 10,
      delayMs: 300,
      limit: 200,
      force,
    });
    console.log('Backfill complete:', JSON.stringify(summary, null, 2));
  } catch (error) {
    console.error('Backfill failed:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
