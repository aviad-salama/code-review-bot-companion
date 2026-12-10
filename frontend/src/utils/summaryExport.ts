import { CRITERION_STATUS, DEBATE_OUTCOME } from '../config';
import type {
  CriterionStatus,
  DebateOutcome,
  ReviewSession,
} from '../types';

export function formatCriterionStatusLabel(status: CriterionStatus): string {
  switch (status) {
    case CRITERION_STATUS.NEEDS_FIX:
      return 'Needs Fix';
    case CRITERION_STATUS.NOT_APPLICABLE:
      return 'Not Applicable';
    default:
      return 'No Changes Needed';
  }
}

export function formatDebateOutcomeLabel(outcome: DebateOutcome): string {
  switch (outcome) {
    case DEBATE_OUTCOME.CONSENSUS_UPDATED:
      return 'Consensus Updated';
    case DEBATE_OUTCOME.CONSENSUS_KEPT:
      return 'Accepted Bot Verdict';
    case DEBATE_OUTCOME.TURN_LIMIT_REACHED:
      return 'Turn Limit Reached';
    case DEBATE_OUTCOME.REVIEWER_OVERRIDDEN:
      return 'Overridden by Reviewer';
    case DEBATE_OUTCOME.IN_PROGRESS:
      return 'Discussion Active';
    default:
      return 'Bot Initial Verdict';
  }
}

export function formatScoreDelta(initialScore: number, finalScore: number): string {
  const diff = Math.round((finalScore - initialScore) * 10) / 10;
  if (diff > 0) {
    return `+${diff}`;
  }
  if (diff < 0) {
    return `${diff}`;
  }
  return '0';
}

/** Builds a clean Markdown summary report reflecting all post-discussion updates. */
export function buildSummaryMarkdown(session: ReviewSession): string {
  const lines: string[] = [];
  const deltaLabel = formatScoreDelta(session.initialOverallScore, session.overallScore);
  const createdDate = new Date(session.createdAt).toLocaleString('en-US');

  lines.push(`# Code Review Summary — ${session.projectName}`);
  lines.push('');
  lines.push(`- **Generated:** ${createdDate}`);
  lines.push(`- **Model Used:** ${session.modelUsed}`);
  lines.push(`- **Files Inspected:** ${session.analyzedFilesCount}`);
  lines.push(`- **Initial Quality Score:** ${session.initialOverallScore} / 100`);
  lines.push(`- **Final Quality Score:** ${session.overallScore} / 100 (Change: ${deltaLabel})`);
  lines.push('');

  const actionItems = session.evaluations.filter(
    (item) => item.status === CRITERION_STATUS.NEEDS_FIX,
  );

  lines.push(`## Action Items — Required Fixes (${actionItems.length})`);
  lines.push('');

  if (actionItems.length === 0) {
    lines.push('No required code changes remain after the review.');
    lines.push('');
  } else {
    for (const evaluation of actionItems) {
      const discussion = session.discussions[evaluation.criterionId];
      let scoreText = 'N/A';
      if (evaluation.score !== null) {
        scoreText = `${evaluation.score}/10`;
      }

      lines.push(`### ${evaluation.criterionName} (${scoreText})`);
      lines.push(evaluation.summary);
      lines.push('');

      if (discussion && discussion.overrideNote) {
        lines.push(`> **Reviewer Note:** ${discussion.overrideNote}`);
        lines.push('');
      }

      if (evaluation.findings.length === 0) {
        lines.push('- Flagged for attention by reviewer decision (no specific line citations).');
        lines.push('');
      } else {
        for (const finding of evaluation.findings) {
          let lineRange = `Lines ${finding.startLine}-${finding.endLine}`;
          if (finding.startLine === finding.endLine) {
            lineRange = `Line ${finding.startLine}`;
          }

          lines.push(
            `- **[${finding.severity.toUpperCase()}]** \`${finding.file}\` (${lineRange}): ${finding.explanation}`,
          );
          lines.push(`  - **Suggested Fix:** ${finding.suggestion}`);
        }
        lines.push('');
      }
    }
  }

  lines.push('## Complete 13-Criteria Final Breakdown');
  lines.push('');
  lines.push('| # | Criterion | Weight | Status | Score | Resolution |');
  lines.push('| --- | --- | --- | --- | --- | --- |');

  session.evaluations.forEach((evaluation, index) => {
    const discussion = session.discussions[evaluation.criterionId];
    let outcomeLabel = 'Bot Initial Verdict';
    if (discussion) {
      outcomeLabel = formatDebateOutcomeLabel(discussion.outcome);
    }

    let scoreText = 'N/A';
    if (evaluation.score !== null) {
      scoreText = `${evaluation.score} / 10`;
    }

    const statusText = formatCriterionStatusLabel(evaluation.status);
    lines.push(
      `| ${index + 1} | ${evaluation.criterionName} | ${evaluation.weight}% | ${statusText} | ${scoreText} | ${outcomeLabel} |`,
    );
  });

  lines.push('');
  return lines.join('\n');
}

/** Triggers a browser download of the generated Markdown review summary. */
export function downloadSummaryMarkdown(projectName: string, markdown: string): void {
  const safeSlug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  let fileBase = safeSlug;
  if (!fileBase) {
    fileBase = 'code-review';
  }

  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${fileBase}-review-summary.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}