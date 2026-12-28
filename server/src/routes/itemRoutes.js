import { Router } from 'express';
import {
  analyzeItem,
  createItem,
  deleteItem,
  getItemById,
  getItems,
  updateItemStatus,
} from '../controllers/itemController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', getItems);
router.get('/:id', getItemById);
router.post('/', authMiddleware, uploadSingleImage, createItem);
router.post('/:id/analyze', authMiddleware, analyzeItem);
router.patch('/:id/status', authMiddleware, updateItemStatus);
router.delete('/:id', authMiddleware, deleteItem);

export default router;
