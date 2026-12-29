import { Router } from 'express';
import {
  createClaim,
  finalClaimDecision,
  getClaimById,
  getClaimContact,
  getMyClaims,
  markClaimReturned,
  reviewClaim,
  submitClaimAnswer,
  verifyClaim,
} from '../controllers/claimController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { uploadOptionalClaimImage } from '../middleware/uploadMiddleware.js';

const router = Router();

const claimCreateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many claim requests. Please wait before trying again.',
});

const claimVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many verification attempts. Please wait before trying again.',
});

router.use(authMiddleware);

router.post('/', claimCreateLimiter, uploadOptionalClaimImage, createClaim);
router.get('/me', getMyClaims);
router.get('/:id', getClaimById);
router.post('/:id/review', reviewClaim);
router.post('/:id/answer', claimVerifyLimiter, submitClaimAnswer);
router.post('/:id/verify', claimVerifyLimiter, verifyClaim);
router.post('/:id/final-decision', finalClaimDecision);
router.post('/:id/mark-returned', markClaimReturned);
router.get('/:id/contact', getClaimContact);

export default router;
