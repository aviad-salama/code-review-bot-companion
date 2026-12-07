import { Router } from 'express';
import healthRoutes from './health/index.js';

const router = Router();

router.use('/health', healthRoutes);

export default router;
