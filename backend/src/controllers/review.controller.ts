import type { NextFunction, Request, Response } from 'express';
import type { RawSourceFile } from '../agents/index.js';
import { ServiceError } from '../errors/index.js';
import { classifyError } from '../middleware/index.js';
import {
  acceptBotCriterionVerdict,
  createReviewSession,
  getReviewSessionById,
  overrideCriterionDecision,
  sendCriterionChatMessage,
} from '../services/index.js';
import {
  analyzeBodySchema,
  chatBodySchema,
  criterionParamsSchema,
  overrideBodySchema,
  parseClientFilteredFiles,
  parseForceIncludePaths,
  reviewParamsSchema,
} from './review.schemas.js';

function writeSseEvent(res: Response, eventName: string, payload: unknown): void {
  if (res.writableEnded) {
    return;
  }
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

/**
 * Accepts uploaded files, runs the 13-criteria inspection, and either streams live
 * SSE progress events (when Accept: text/event-stream is requested) or returns JSON.
 */
export async function analyzeCodebaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const acceptHeader = req.headers.accept ?? '';
  const wantsStream = acceptHeader.includes('text/event-stream');
  let streamStarted = false;

  try {
    if (!Array.isArray(req.files) || req.files.length === 0) {
      throw new ServiceError(400, 'Please upload at least one source code file.');
    }

    const bodyValidation = analyzeBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      throw new ServiceError(400, 'Invalid analysis request payload.');
    }

    const {
      paths,
      projectName: requestedName,
      filteredOutFiles: rawFilteredJson,
      forceIncludePaths: rawForceIncludeJson,
    } = bodyValidation.data;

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

    const clientFilteredOutFiles = parseClientFilteredFiles(rawFilteredJson);
    const forceIncludePaths = parseForceIncludePaths(rawForceIncludeJson);

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
      streamStarted = true;

      const abortController = new AbortController();
      const handleClientDisconnect = (): void => {
        if (!res.writableEnded) {
          abortController.abort();
        }
      };
      res.on('close', handleClientDisconnect);

      try {
        const session = await createReviewSession(projectName, rawFiles, {
          clientFilteredOutFiles,
          forceIncludePaths,
          abortSignal: abortController.signal,
          onProgress: (event) => {
            writeSseEvent(res, 'progress', event);
          },
        });

        if (!abortController.signal.aborted) {
          writeSseEvent(res, 'complete', session);
          res.end();
        }
      } finally {
        res.off('close', handleClientDisconnect);
      }
      return;
    }

    const session = await createReviewSession(projectName, rawFiles, {
      clientFilteredOutFiles,
      forceIncludePaths,
    });
    res.status(201).json(session);
  } catch (error) {
    if (streamStarted) {
      const { message } = classifyError(error);
      writeSseEvent(res, 'error', { error: message });
      res.end();
      return;
    }
    next(error);
  }
}

/** Returns an existing review session by its unique ID. */
export function getReviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const paramsValidation = reviewParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      throw new ServiceError(400, 'Missing or invalid review ID.');
    }

    const session = getReviewSessionById(paramsValidation.data.reviewId);
    if (!session) {
      throw new ServiceError(404, 'Review session not found.');
    }

    res.json(session);
  } catch (error) {
    next(error);
  }
}

/** Handles one interactive chat/debate message for a specific criterion. */
export async function chatCriterionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      throw new ServiceError(400, 'Invalid review or criterion ID.');
    }

    const bodyValidation = chatBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      throw new ServiceError(400, 'Please provide a non-empty chat message.');
    }

    const updatedSession = await sendCriterionChatMessage(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
      bodyValidation.data.message,
    );

    res.json(updatedSession);
  } catch (error) {
    next(error);
  }
}

/** Accepts the bot's current criterion evaluation and locks the discussion. */
export function acceptCriterionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      throw new ServiceError(400, 'Invalid review or criterion ID.');
    }

    const updatedSession = acceptBotCriterionVerdict(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
    );

    res.json(updatedSession);
  } catch (error) {
    next(error);
  }
}

/** Applies a manual reviewer override for a criterion and returns the updated session. */
export function overrideCriterionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      throw new ServiceError(400, 'Invalid review or criterion ID.');
    }

    const bodyValidation = overrideBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      throw new ServiceError(400, 'Invalid override payload.');
    }

    const updatedSession = overrideCriterionDecision(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
      bodyValidation.data,
    );

    res.json(updatedSession);
  } catch (error) {
    next(error);
  }
}