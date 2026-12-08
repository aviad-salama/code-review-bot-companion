import { Router } from 'express';
import multer from 'multer';
import { analyzeCodebaseHandler, getReviewHandler } from '../../controllers/index.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 150,
  },
});

router.post('/analyze', upload.array('files', 150), analyzeCodebaseHandler);
router.get('/:reviewId', getReviewHandler);

export default router;
