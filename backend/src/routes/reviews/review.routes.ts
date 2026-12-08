import { Router } from 'express';
import { analyzeCodebaseHandler, getReviewHandler } from '../../controllers/index.js';
import { uploadCodebaseFiles } from '../../middleware/index.js';

const router = Router();

router.post('/analyze', uploadCodebaseFiles, analyzeCodebaseHandler);
router.get('/:reviewId', getReviewHandler);

export default router;
