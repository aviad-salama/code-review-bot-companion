import { Router } from 'express';
import {
  acceptCriterionHandler,
  analyzeCodebaseHandler,
  chatCriterionHandler,
  getReviewHandler,
  overrideCriterionHandler,
} from '../../controllers/index.js';
import { uploadCodebaseFiles } from '../../middleware/index.js';

const router = Router();

router.post('/analyze', uploadCodebaseFiles, analyzeCodebaseHandler);
router.get('/:reviewId', getReviewHandler);
router.post('/:reviewId/criteria/:criterionId/chat', chatCriterionHandler);
router.post('/:reviewId/criteria/:criterionId/accept', acceptCriterionHandler);
router.post('/:reviewId/criteria/:criterionId/override', overrideCriterionHandler);

export default router;