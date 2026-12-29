import { Router } from 'express';
import {
  analyzeItem,
  createItem,
  deleteItem,
  generateItemEmbedding,
  getItemById,
  getItems,
  getRecommendedFoundItems,
  updateItem,
  updateItemStatus,
} from '../controllers/itemController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', getItems);
router.get('/recommendations', authMiddleware, getRecommendedFoundItems);
router.get('/:id', getItemById);
router.post('/', authMiddleware, uploadSingleImage, createItem);
router.patch('/:id', authMiddleware, updateItem);
router.post('/:id/analyze', authMiddleware, analyzeItem);
router.post('/:id/generate-embedding', authMiddleware, generateItemEmbedding);
router.patch('/:id/status', authMiddleware, updateItemStatus);
router.delete('/:id', authMiddleware, deleteItem);

export default router;
