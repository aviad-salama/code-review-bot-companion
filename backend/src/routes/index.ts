import { Router } from 'express';
import healthRoutes from './health/index.js';
import reviewRoutes from './reviews/index.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/reviews', reviewRoutes);

export default router;
