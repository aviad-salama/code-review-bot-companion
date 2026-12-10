import type { NextFunction, Request, Response } from 'express';
import type { RawSourceFile } from '../agents/index.js';
import { ServiceError } from '../errors/index.js';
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
  reviewParamsSchema,
} from './review.schemas.js';

/** Accepts uploaded files, runs the 13-criteria inspection, and returns the session. */
export async function analyzeCodebaseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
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

    const clientFilteredFiles = parseClientFilteredFiles(rawFilteredJson);
    const session = await createReviewSession(projectName, rawFiles, clientFilteredFiles);
    res.status(201).json(session);
  } catch (error) {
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