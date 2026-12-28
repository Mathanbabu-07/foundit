import { Router } from 'express';
import { getMyItems } from '../controllers/itemController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/me/items', authMiddleware, getMyItems);

export default router;
