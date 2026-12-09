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

/** Verifies that every finding cites an existing analyzed file and valid line range. */
export function sanitizeFindings(
  findings: CriterionFinding[],
  files: NumberedSourceFile[],
): CriterionFinding[] {
  const filesByPath = new Map<string, NumberedSourceFile>();
  for (const file of files) {
    filesByPath.set(file.path, file);
  }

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
    } else {
      console.warn(`Dropped finding referencing unanalyzed file path: "${finding.file}"`);
    }
  }

  return verified;
}

/** Clamps a numeric criterion score to the 0-10 rubric scale. */
export function clampScore(score: number | null): number | null {
  if (score === null) {
    return null;
  }

  const bounded = Math.max(0, Math.min(10, score));
  return Math.round(bounded * 10) / 10;
}

/**
 * Aligns raw model evaluations to the 13 configured criteria, verifies file and line
 * bounds, and enforces consistency between findings, status, and numeric score.
 */
export function sanitizeInspectionEvaluations(
  rawEvaluations: RawCriterionEvaluation[],
  files: NumberedSourceFile[],
): CriterionEvaluation[] {
  const byId = new Map<string, RawCriterionEvaluation>();
  for (const item of rawEvaluations) {
    byId.set(item.criterionId, item);
  }

  return QUALITY_CRITERIA.map((criterion): CriterionEvaluation => {
    const match = byId.get(criterion.id);

    if (!match) {
      console.warn(`Model omitted criterion "${criterion.id}" in inspection output.`);
      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        weight: criterion.weight,
        score: null,
        status: CRITERION_STATUS.NOT_APPLICABLE,
        summary: 'Criterion was not returned by the model in this inspection pass.',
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

    const verifiedFindings = sanitizeFindings(match.findings, files);
    let finalStatus = match.status;
    let finalScore = clampScore(match.score);

    if (verifiedFindings.length > 0) {
      finalStatus = CRITERION_STATUS.NEEDS_FIX;
      if (finalScore === null || finalScore >= 10) {
        finalScore = 9;
      }
    }

    return {
      criterionId: criterion.id,
      criterionName: criterion.name,
      weight: criterion.weight,
      score: finalScore,
      status: finalStatus,
      summary: match.summary,
      findings: verifiedFindings,
    };
  });
}