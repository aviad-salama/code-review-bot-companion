import { Request, Response } from 'express';
import { createReviewSession, getReviewSessionById } from '../services/index.js';
import type { RawSourceFile } from '../agents/index.js';

interface AnalyzeRequestBody {
  projectName?: string;
  paths?: string | string[];
}

export async function analyzeCodebaseHandler(req: Request, res: Response): Promise<void> {
  try {
    const uploadedFiles = req.files as Express.Multer.File[] | undefined;

    if (!uploadedFiles || uploadedFiles.length === 0) {
      res.status(400).json({ error: 'Please upload at least one source code file.' });
      return;
    }

    const body = req.body as AnalyzeRequestBody;
    let rawPaths: string[];
    if (typeof body.paths === 'string') {
      rawPaths = [body.paths];
    } else if (Array.isArray(body.paths)) {
      rawPaths = body.paths;
    } else {
      rawPaths = [];
    }

    const rawFiles: RawSourceFile[] = uploadedFiles.map((file, index) => ({
      path: rawPaths[index] || file.originalname,
      content: file.buffer.toString('utf-8'),
    }));

    const projectName = body.projectName?.trim() || 'Uploaded Project';
    const session = await createReviewSession(projectName, rawFiles);

    res.status(201).json(session);
  } catch (error) {
    let message = 'Failed to analyze codebase.';
    if (error instanceof Error) {
      message = error.message;
    }

    console.error('Code inspection failed:', error);
    res.status(500).json({ error: message });
  }
}

export function getReviewHandler(req: Request, res: Response): void {
  const reviewId = String(req.params.reviewId ?? '');
  const session = getReviewSessionById(reviewId);

  if (!session) {
    res.status(404).json({ error: 'Review session not found.' });
    return;
  }

  res.json(session);
}
