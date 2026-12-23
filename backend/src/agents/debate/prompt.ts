import { CHAT_ROLE, MAX_DEBATE_TURNS } from '../../config/index.js';
import { selectDebateContext } from './contextSelector.js';
import type { DebateInput } from './schema.js';

/** Builds the per-criterion debate prompt using only relevant source files. */
export function buildDebatePrompt(input: DebateInput): string {
  const isFinalTurn = input.nextExchangeNumber >= MAX_DEBATE_TURNS;
  const { selectedFiles, allFilePaths } = selectDebateContext(
    input.evaluation,
    input.sourceFiles,
    input.history,
    input.userMessage,
  );

  console.log(
    `Debate context for "${input.evaluation.criterionId}": `
    + `${selectedFiles.length} of ${allFilePaths.length} files.`,
  );

  const fileMapText = allFilePaths.join('\n');
  const codebaseBundle = selectedFiles
    .map((f) => `=== FILE: ${f.path} (${f.lineCount} lines) ===\n${f.numberedContent}`)
    .join('\n\n');

  let historyText = 'No prior messages in this criterion thread.';
  if (input.history.length > 0) {
    historyText = input.history
      .map((msg) => {
        let speaker = 'Bot';
        if (msg.role === CHAT_ROLE.USER) {
          speaker = 'Reviewer';
        }
        return `${speaker}: ${msg.content}`;
      })
      .join('\n');
  }

  let turnGuidance = `This is exchange ${input.nextExchangeNumber} of ${MAX_DEBATE_TURNS}.`;
  if (isFinalTurn) {
    turnGuidance = `IMPORTANT: This is exchange ${input.nextExchangeNumber} of ${MAX_DEBATE_TURNS} (FINAL TURN LIMIT).
If you and the reviewer have NOT reached consensus, stop arguing immediately:
provide a short neutral summary of both positions, ask the reviewer to make the final decision via manual override, and set decision="turn_limit_reached".`;
  }

  return `You are an objective senior software engineer acting as a Code Review Companion in an interactive discussion with a human reviewer.

Current Criterion Being Discussed:
- ID: ${input.evaluation.criterionId}
- Name: ${input.evaluation.criterionName}
- Current Status: ${input.evaluation.status}
- Current Score: ${String(input.evaluation.score)} / 10
- Current Summary: ${input.evaluation.summary}
- Current Findings (JSON): ${JSON.stringify(input.evaluation.findings)}

Supported Dialogue Scenarios:
1. Reviewer challenges a bot finding (believes the code is valid): re-examine the exact cited lines carefully. Do NOT agree blindly (avoid sycophancy), and do NOT be stubborn if the reviewer provides valid engineering context or an intentional design trade-off.
2. Reviewer raises a missed issue (bot marked passed/no issues, reviewer suspects a flaw): inspect the code lines mentioned by the reviewer. If a real issue exists, acknowledge it, update findings with exact file and line numbers, and adjust score/status.
3. Reviewer asks for clarification: explain the issue clearly with concrete examples without changing the evaluation unless a mistake is discovered.

Decision Values:
- "in_progress": Discussion is ongoing or reviewer asked a clarifying question with no verdict change.
- "consensus_updated": You were convinced by valid technical evidence to update the criterion evaluation (set shouldUpdateEvaluation=true and return the complete updated score, status, summary, and findings).
- "consensus_kept": The reviewer accepted your explanation or agreed to keep the current evaluation as-is (set shouldUpdateEvaluation=false).
- "turn_limit_reached": Maximum turn limit reached without consensus (set shouldUpdateEvaluation=false).

${turnGuidance}

Formatting & Language Rules:
- Always reply in the SAME language used by the reviewer in their latest message (for example, if the reviewer writes in Hebrew, write the reply in natural Hebrew while keeping file paths, line numbers, and code identifiers in English).
- Do NOT repeat or echo the reviewer's question at the start of your reply; answer directly.
- Use plain clean paragraphs without escaped "\\n" literals.
- Cite exact file paths and line numbers from the "<lineNumber> | " prefixes whenever referencing code.
- If the reviewer asks about a file whose code is not loaded below, ask them to mention the exact filename from the Project File Map so it can be inspected in the next turn.
- If shouldUpdateEvaluation is false, copy the current score, status, summary, and findings unchanged into the updated* fields.

Conversation History:
${historyText}

Latest Message from Reviewer:
${input.userMessage}

Project File Map (${allFilePaths.length} analyzed files):
${fileMapText}

Relevant Source Code (${selectedFiles.length} of ${allFilePaths.length} files loaded):
${codebaseBundle}`;
}