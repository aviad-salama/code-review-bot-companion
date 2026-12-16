import { z } from 'zod';
import { CRITERION_STATUS, FILTER_REASON } from '../config/index.js';
import type { FilteredOutFile } from '../agents/index.js';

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
  FILTER_REASON.MANUALLY_EXCLUDED,
] as const;

const filteredOutFileSchema = z.object({
  path: z.string().min(1),
  reason: z.enum(FILTER_REASON_VALUES),
  detail: z.string().min(1),
});

export const analyzeBodySchema = z.object({
  projectName: z.string().optional(),
  paths: z.union([z.string(), z.array(z.string())]).optional(),
  filteredOutFiles: z.string().optional(),
  forceIncludePaths: z.string().optional(),
});

export const reviewParamsSchema = z.object({
  reviewId: z.string().min(1),
});

export const criterionParamsSchema = z.object({
  reviewId: z.string().min(1),
  criterionId: z.string().min(1),
});

export const chatBodySchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

export const overrideBodySchema = z.object({
  status: z.enum([
    CRITERION_STATUS.NEEDS_FIX,
    CRITERION_STATUS.PASSED,
    CRITERION_STATUS.NOT_APPLICABLE,
  ]),
  score: z.number().min(0).max(10).nullable(),
  summary: z.string().trim().max(1000).optional(),
  note: z.string().trim().max(1000).optional(),
});

/** Safely parses optional client-side pre-filter metadata JSON using Zod. */
export function parseClientFilteredFiles(rawJson: string | undefined): FilteredOutFile[] {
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

/** Safely parses optional manually included file paths JSON using Zod. */
export function parseForceIncludePaths(rawJson: string | undefined): Set<string> {
  if (!rawJson) {
    return new Set<string>();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return new Set<string>();
  }

  const validation = z.array(z.string().min(1)).safeParse(parsed);
  if (!validation.success) {
    return new Set<string>();
  }

  return new Set(validation.data);
}