import { CRITERION_STATUS, QUALITY_CRITERIA } from '../../config/index.js';
import type { NumberedSourceFile } from '../ingestion/index.js';
import type {
  CriterionEvaluation,
  CriterionFinding,
  RawCriterionEvaluation,
} from './schema.js';

function resolveAnalyzedFile(
  reportedPath: string,
  filesByPath: Map<string, NumberedSourceFile>,
  files: NumberedSourceFile[],
): NumberedSourceFile | undefined {
  const normalized = reportedPath.replace(/\\/g, '/').trim();
  const exactMatch = filesByPath.get(normalized);
  if (exactMatch) {
    return exactMatch;
  }

  // Fall back to a unique suffix match if the model omitted the root folder prefix.
  const suffixMatches: NumberedSourceFile[] = [];
  for (const file of files) {
    if (file.path.endsWith(`/${normalized}`)) {
      suffixMatches.push(file);
    }
  }

  if (suffixMatches.length === 1) {
    return suffixMatches[0];
  }

  return undefined;
}

function sanitizeFindings(
  findings: CriterionFinding[],
  filesByPath: Map<string, NumberedSourceFile>,
  files: NumberedSourceFile[],
): CriterionFinding[] {
  const verified: CriterionFinding[] = [];

  for (const finding of findings) {
    const matchedFile = resolveAnalyzedFile(finding.file, filesByPath, files);
    if (matchedFile) {
      const rawStart = Math.min(finding.startLine, finding.endLine);
      const rawEnd = Math.max(finding.startLine, finding.endLine);
      const clampedStart = Math.max(1, Math.min(matchedFile.lineCount, rawStart));
      const clampedEnd = Math.max(1, Math.min(matchedFile.lineCount, rawEnd));

      verified.push({
        ...finding,
        file: matchedFile.path,
        startLine: clampedStart,
        endLine: clampedEnd,
      });
    }
  }

  return verified;
}

function clampScore(score: number | null): number | null {
  if (score === null) {
    return null;
  }

  const bounded = Math.max(0, Math.min(10, score));
  return Math.round(bounded * 10) / 10;
}

/**
 * Aligns raw model evaluations to the 13 configured criteria and verifies
 * that every finding references an existing file and valid line range.
 */
export function sanitizeInspectionEvaluations(
  rawEvaluations: RawCriterionEvaluation[],
  files: NumberedSourceFile[],
): CriterionEvaluation[] {
  const byId = new Map<string, RawCriterionEvaluation>();
  for (const item of rawEvaluations) {
    byId.set(item.criterionId, item);
  }

  const filesByPath = new Map<string, NumberedSourceFile>();
  for (const file of files) {
    filesByPath.set(file.path, file);
  }

  return QUALITY_CRITERIA.map((criterion): CriterionEvaluation => {
    const match = byId.get(criterion.id);

    if (!match) {
      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        weight: criterion.weight,
        score: 10,
        status: CRITERION_STATUS.PASSED,
        summary: 'No issues identified for this criterion.',
        findings: [],
      };
    }

    if (match.status === CRITERION_STATUS.NOT_APPLICABLE) {
      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        weight: criterion.weight,
        score: null,
        status: CRITERION_STATUS.NOT_APPLICABLE,
        summary: match.summary,
        findings: [],
      };
    }

    const verifiedFindings = sanitizeFindings(match.findings, filesByPath, files);

    return {
      criterionId: criterion.id,
      criterionName: criterion.name,
      weight: criterion.weight,
      score: clampScore(match.score),
      status: match.status,
      summary: match.summary,
      findings: verifiedFindings,
    };
  });
}
