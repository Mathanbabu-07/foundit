import { Router } from 'express';
import authRoutes from './authRoutes.js';
import claimRoutes from './claimRoutes.js';
import healthRoutes from './health.routes.js';
import itemRoutes from './itemRoutes.js';
import matchRoutes from './matchRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import userRoutes from './userRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/items', itemRoutes);
router.use('/matches', matchRoutes);
router.use('/claims', claimRoutes);
router.use('/notifications', notificationRoutes);
router.use('/users', userRoutes);

export default router;
