import type { Request, Response } from 'express';
import { z } from 'zod';
import { createReviewSession, getReviewSessionById } from '../services/index.js';
import type { RawSourceFile } from '../agents/index.js';

const analyzeBodySchema = z.object({
  projectName: z.string().optional(),
  paths: z.union([z.string(), z.array(z.string())]).optional(),
});

const reviewParamsSchema = z.object({
  reviewId: z.string().min(1),
});

function formatFriendlyErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Failed to analyze codebase.';
  }

  const rawMessage = error.message;
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return 'Gemini API rate limit reached (too many tokens in one minute). Please wait 15 seconds and try again.';
  }

  if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    return 'Gemini servers are currently busy. Please try again in a few seconds.';
  }

  return rawMessage;
}

/** Accepts uploaded files, runs the 13-criteria inspection, and returns the session. */
export async function analyzeCodebaseHandler(req: Request, res: Response): Promise<void> {
  try {
    if (!Array.isArray(req.files) || req.files.length === 0) {
      res.status(400).json({ error: 'Please upload at least one source code file.' });
      return;
    }

    const bodyValidation = analyzeBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      res.status(400).json({ error: 'Invalid analysis request payload.' });
      return;
    }

    const { paths, projectName: requestedName } = bodyValidation.data;
    let rawPaths: string[] = [];
    if (Array.isArray(paths)) {
      rawPaths = paths;
    } else if (paths) {
      rawPaths = [paths];
    }

    const rawFiles: RawSourceFile[] = req.files.map((file, index) => {
      let filePath = file.originalname;
      if (rawPaths[index]) {
        filePath = rawPaths[index];
      }
      return {
        path: filePath,
        content: file.buffer.toString('utf-8'),
      };
    });

    let projectName = 'Uploaded Project';
    if (requestedName && requestedName.trim().length > 0) {
      projectName = requestedName.trim();
    }

    const session = await createReviewSession(projectName, rawFiles);
    res.status(201).json(session);
  } catch (error) {
    const message = formatFriendlyErrorMessage(error);
    console.error('Code inspection failed:', error);
    res.status(500).json({ error: message });
  }
}

/** Returns an existing review session by its unique ID. */
export function getReviewHandler(req: Request, res: Response): void {
  const paramsValidation = reviewParamsSchema.safeParse(req.params);
  if (!paramsValidation.success) {
    res.status(400).json({ error: 'Missing or invalid review ID.' });
    return;
  }

  const session = getReviewSessionById(paramsValidation.data.reviewId);
  if (!session) {
    res.status(404).json({ error: 'Review session not found.' });
    return;
  }

  res.json(session);
}
