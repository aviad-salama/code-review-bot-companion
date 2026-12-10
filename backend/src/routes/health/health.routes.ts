import { Router, Request, Response } from 'express';

const router = Router();

/** The frontend polls this endpoint to show the current API connection status. */
router.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Code Review Bot Companion API',
    timestamp: new Date().toISOString(),
  });
});

export default router;
