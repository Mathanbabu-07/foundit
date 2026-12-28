import { Router } from 'express';
import authRoutes from './authRoutes.js';
import healthRoutes from './health.routes.js';
import itemRoutes from './itemRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/items', itemRoutes);
router.use('/users', userRoutes);

export default router;
