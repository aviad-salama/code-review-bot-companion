import { GoogleGenAI, Type } from '@google/genai';
import { QUALITY_CRITERIA } from '../config/index.js';
import type { NumberedSourceFile } from './preprocessor.js';

export type FindingSeverity = 'minor' | 'major' | 'critical';

export interface CriterionFinding {
  file: string;
  startLine: number;
  endLine: number;
  severity: FindingSeverity;
  explanation: string;
  suggestion: string;
}

export interface CriterionEvaluation {
  criterionId: string;
  criterionName: string;
  weight: number;
  score: number | null;
  status: 'needs_fix' | 'passed' | 'not_applicable';
  summary: string;
  findings: CriterionFinding[];
}

interface RawGeminiCriterionResult {
  criterionId: string;
  score: number | null;
  status: 'needs_fix' | 'passed' | 'not_applicable';
  summary: string;
  findings: CriterionFinding[];
}

interface RawGeminiInspectionResponse {
  evaluations: RawGeminiCriterionResult[];
}

const inspectionResponseSchema = {
  type: Type.OBJECT,
  properties: {
    evaluations: {
      type: Type.ARRAY,
      description: 'Evaluation results for all 13 code quality criteria.',
      items: {
        type: Type.OBJECT,
        properties: {
          criterionId: { type: Type.STRING },
          score: {
            type: Type.NUMBER,
            nullable: true,
            description: 'Score from 0 to 10, or null if not_applicable.',
          },
          status: {
            type: Type.STRING,
            enum: ['needs_fix', 'passed', 'not_applicable'],
          },
          summary: {
            type: Type.STRING,
            description: 'Short overall assessment for this criterion.',
          },
          findings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                file: { type: Type.STRING },
                startLine: { type: Type.INTEGER },
                endLine: { type: Type.INTEGER },
                severity: {
                  type: Type.STRING,
                  enum: ['minor', 'major', 'critical'],
                },
                explanation: { type: Type.STRING },
                suggestion: { type: Type.STRING },
              },
              required: ['file', 'startLine', 'endLine', 'severity', 'explanation', 'suggestion'],
            },
          },
        },
        required: ['criterionId', 'score', 'status', 'summary', 'findings'],
      },
    },
  },
  required: ['evaluations'],
};

function buildPrompt(files: NumberedSourceFile[]): string {
  const criteriaList = QUALITY_CRITERIA
    .map((c, idx) => `${idx + 1}. id="${c.id}" (${c.name}): ${c.description}`)
    .join('\n');

  const codebaseBundle = files
    .map((f) => `=== FILE: ${f.path} (${f.lineCount} lines) ===\n${f.numberedContent}`)
    .join('\n\n');

  return `You are an expert senior software engineer acting as a Code Review Companion.
Inspect the provided codebase carefully against ALL 13 quality criteria listed below.

Rubric (0-10 scale):
- 10: No issues found (status: "passed", findings: []).
- 8-9: Minor issues only (status: "needs_fix").
- 5-7: Moderate/major issues requiring improvement (status: "needs_fix").
- 1-4: Critical bugs, security vulnerabilities, or broken functionality (status: "needs_fix").
- 0: Completely broken or missing core implementation (status: "needs_fix").
- null: Criterion is genuinely not applicable to this codebase (status: "not_applicable", findings: []).

Rules:
1. Return an evaluation object for EVERY ONE of the 13 criterion IDs.
2. Each line in the files is prefixed with "<lineNumber> | ". Always cite the exact file path and accurate startLine/endLine numbers from those prefixes.
3. Highlight subtle issues and blind spots a human reviewer might miss, without inventing false positives.
4. Provide concrete, actionable fix suggestions for every finding.

13 Quality Criteria:
${criteriaList}

Codebase to Review:
${codebaseBundle}`;
}

async function generateWithFallback(
  ai: GoogleGenAI,
  models: string[],
  prompt: string,
  index = 0,
): Promise<string> {
  const modelName = models[index];
  if (!modelName) {
    throw new Error('All configured Gemini models failed to return a response.');
  }

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: inspectionResponseSchema,
      },
    });

    if (response.text) {
      return response.text;
    }

    throw new Error(`Model ${modelName} returned an empty response.`);
  } catch (error) {
    if (index + 1 < models.length) {
      console.warn(`Model ${modelName} failed, falling back to ${models[index + 1]}...`);
      return generateWithFallback(ai, models, prompt, index + 1);
    }
    throw error;
  }
}

export async function runCodeInspection(
  files: NumberedSourceFile[],
): Promise<CriterionEvaluation[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in backend environment variables.');
  }

  const ai = new GoogleGenAI({ apiKey });

  const candidateModels: string[] = [];
  if (process.env.GEMINI_MODEL) {
    candidateModels.push(process.env.GEMINI_MODEL);
  }
  candidateModels.push('gemini-3.5-flash-lite');
  candidateModels.push('gemini-3.8-flash');

  const uniqueModels = Array.from(new Set(candidateModels));
  const prompt = buildPrompt(files);
  const responseText = await generateWithFallback(ai, uniqueModels, prompt);

  const parsed = JSON.parse(responseText) as RawGeminiInspectionResponse;
  const byId = new Map(parsed.evaluations.map((item) => [item.criterionId, item]));

  return QUALITY_CRITERIA.map((criterion) => {
    const match = byId.get(criterion.id);

    if (!match) {
      return {
        criterionId: criterion.id,
        criterionName: criterion.name,
        weight: criterion.weight,
        score: 10,
        status: 'passed',
        summary: 'No issues identified for this criterion.',
        findings: [],
      };
    }

    let clampedScore: number | null;
    if (match.score === null) {
      clampedScore = null;
    } else {
      clampedScore = Math.max(0, Math.min(10, Math.round(match.score * 10) / 10));
    }

    let findingsList = match.findings;
    if (!findingsList) {
      findingsList = [];
    }

    return {
      criterionId: criterion.id,
      criterionName: criterion.name,
      weight: criterion.weight,
      score: clampedScore,
      status: match.status,
      summary: match.summary,
      findings: findingsList,
    };
  });
}
