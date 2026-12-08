import { Router } from 'express';
import healthRoutes from './health/index.js';

/** Collects API route groups mounted under the /api prefix. */
const router = Router();

router.use('/health', healthRoutes);

export default router;
