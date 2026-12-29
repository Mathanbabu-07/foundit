import { Router } from 'express';
import {
  getMatchById,
  getMatches,
  runBackfill,
  updateMatchStatus,
} from '../controllers/matchController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', getMatches);
router.post('/backfill', runBackfill);
router.get('/:id', getMatchById);
router.patch('/:id/status', updateMatchStatus);

export default router;
