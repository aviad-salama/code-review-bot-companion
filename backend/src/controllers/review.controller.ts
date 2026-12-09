import type { Request, Response } from 'express';
import { z } from 'zod';
import { CRITERION_STATUS, FILTER_REASON } from '../config/index.js';
import {
  ServiceError,
  acceptBotCriterionVerdict,
  createReviewSession,
  getReviewSessionById,
  overrideCriterionDecision,
  sendCriterionChatMessage,
} from '../services/index.js';
import type { FilteredOutFile, RawSourceFile } from '../agents/index.js';

const FILTER_REASON_VALUES = [
  FILTER_REASON.IGNORED_DIRECTORY,
  FILTER_REASON.UNSUPPORTED_EXTENSION,
  FILTER_REASON.STYLESHEET,
  FILTER_REASON.FILE_TOO_LARGE,
  FILTER_REASON.EMPTY_FILE,
  FILTER_REASON.LOCKFILE,
  FILTER_REASON.MINIFIED_OR_GENERATED,
  FILTER_REASON.UI_LIBRARY_BOILERPLATE,
  FILTER_REASON.TOOLING_CONFIG,
  FILTER_REASON.UPLOAD_COUNT_LIMIT,
] as const;

const filteredOutFileSchema = z.object({
  path: z.string().min(1),
  reason: z.enum(FILTER_REASON_VALUES),
  detail: z.string().min(1),
});

const analyzeBodySchema = z.object({
  projectName: z.string().optional(),
  paths: z.union([z.string(), z.array(z.string())]).optional(),
  filteredOutFiles: z.string().optional(),
});

const reviewParamsSchema = z.object({
  reviewId: z.string().min(1),
});

const criterionParamsSchema = z.object({
  reviewId: z.string().min(1),
  criterionId: z.string().min(1),
});

const chatBodySchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

const overrideBodySchema = z.object({
  status: z.enum([
    CRITERION_STATUS.NEEDS_FIX,
    CRITERION_STATUS.PASSED,
    CRITERION_STATUS.NOT_APPLICABLE,
  ]),
  score: z.number().min(0).max(10).nullable(),
  summary: z.string().trim().max(1000).optional(),
  note: z.string().trim().max(1000).optional(),
});

function parseClientFilteredFiles(rawJson: string | undefined): FilteredOutFile[] {
  if (!rawJson) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return [];
  }

  const validation = z.array(filteredOutFileSchema).safeParse(parsed);
  if (!validation.success) {
    return [];
  }

  return validation.data;
}

function formatFriendlyErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'Request failed unexpectedly.';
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

function sendErrorResponse(res: Response, error: unknown, contextLabel: string): void {
  if (error instanceof ServiceError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  const message = formatFriendlyErrorMessage(error);
  console.error(`${contextLabel} failed:`, error);
  res.status(500).json({ error: message });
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
    sendErrorResponse(res, error, 'Code inspection');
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

/** Handles one interactive chat/debate message for a specific criterion. */
export async function chatCriterionHandler(req: Request, res: Response): Promise<void> {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      res.status(400).json({ error: 'Invalid review or criterion ID.' });
      return;
    }

    const bodyValidation = chatBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      res.status(400).json({ error: 'Please provide a non-empty chat message.' });
      return;
    }

    const updatedSession = await sendCriterionChatMessage(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
      bodyValidation.data.message,
    );

    res.json(updatedSession);
  } catch (error) {
    sendErrorResponse(res, error, 'Criterion chat');
  }
}

/** Accepts the bot's current criterion evaluation and locks the discussion. */
export function acceptCriterionHandler(req: Request, res: Response): void {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      res.status(400).json({ error: 'Invalid review or criterion ID.' });
      return;
    }

    const updatedSession = acceptBotCriterionVerdict(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
    );

    res.json(updatedSession);
  } catch (error) {
    sendErrorResponse(res, error, 'Accept criterion verdict');
  }
}

/** Applies a manual reviewer override for a criterion and returns the updated session. */
export function overrideCriterionHandler(req: Request, res: Response): void {
  try {
    const paramsValidation = criterionParamsSchema.safeParse(req.params);
    if (!paramsValidation.success) {
      res.status(400).json({ error: 'Invalid review or criterion ID.' });
      return;
    }

    const bodyValidation = overrideBodySchema.safeParse(req.body);
    if (!bodyValidation.success) {
      res.status(400).json({ error: 'Invalid override payload.' });
      return;
    }

    const updatedSession = overrideCriterionDecision(
      paramsValidation.data.reviewId,
      paramsValidation.data.criterionId,
      bodyValidation.data,
    );

    res.json(updatedSession);
  } catch (error) {
    sendErrorResponse(res, error, 'Criterion override');
  }
}