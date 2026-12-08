import { CRITERION_ID } from './constants.js';
import type { CriterionId } from './constants.js';

export interface CriterionDefinition {
  id: CriterionId;
  name: string;
  weight: number;
  description: string;
}

/** The 13 weighted quality criteria evaluated during every code review. */
export const QUALITY_CRITERIA: CriterionDefinition[] = [
  {
    id: CRITERION_ID.IMPLEMENTATION,
    name: 'Implementation',
    weight: 12,
    description: 'Verifies that the code accurately fulfills functional requirements and intended logic.',
  },
  {
    id: CRITERION_ID.BUGS_AND_ERRORS,
    name: 'Bugs and Logical Errors',
    weight: 12,
    description: 'Detects logical flaws, edge-case failures, null/undefined dereferences, and off-by-one bugs.',
  },
  {
    id: CRITERION_ID.SECURITY,
    name: 'Security Vulnerabilities',
    weight: 12,
    description: 'Identifies injection risks, exposed secrets, missing auth checks, and unsafe data handling.',
  },
  {
    id: CRITERION_ID.ERROR_HANDLING,
    name: 'Error Handling',
    weight: 8,
    description: 'Evaluates try/catch usage, graceful failure paths, input validation, and meaningful error messages.',
  },
  {
    id: CRITERION_ID.EFFICIENCY,
    name: 'Efficiency',
    weight: 8,
    description: 'Checks algorithmic complexity (time/space), redundant loops, and unnecessary data transformations.',
  },
  {
    id: CRITERION_ID.PERFORMANCE,
    name: 'Runtime Performance',
    weight: 8,
    description: 'Evaluates I/O bottlenecks, N+1 queries, memory leaks, and blocking operations.',
  },
  {
    id: CRITERION_ID.MODULARITY,
    name: 'Modularity',
    weight: 8,
    description: 'Assesses separation of concerns, single responsibility, cohesion, and coupling across files/functions.',
  },
  {
    id: CRITERION_ID.TESTING,
    name: 'Testing Adequacy',
    weight: 8,
    description: 'Checks presence, coverage, and quality of unit/integration tests and testability of the code.',
  },
  {
    id: CRITERION_ID.READABILITY,
    name: 'Readability',
    weight: 6,
    description: 'Evaluates clear naming conventions, consistent formatting, function length, and code clarity.',
  },
  {
    id: CRITERION_ID.SIMPLICITY,
    name: 'Simplicity',
    weight: 6,
    description: 'Identifies over-engineering, deeply nested conditionals, and unnecessary abstractions.',
  },
  {
    id: CRITERION_ID.DOCUMENTATION,
    name: 'Documentation',
    weight: 4,
    description: 'Checks clarity and accuracy of comments, docstrings, type annotations, and README/usage notes.',
  },
  {
    id: CRITERION_ID.USABILITY,
    name: 'Usability',
    weight: 4,
    description: 'Evaluates API ergonomics, CLI/UI clarity, intuitive interfaces, and helpful user feedback.',
  },
  {
    id: CRITERION_ID.ETHICS_AND_TRANSPARENCY,
    name: 'Ethics and Transparency',
    weight: 4,
    description: 'Checks for algorithmic bias, dark patterns, hidden data collection, and transparent AI/data usage.',
  },
];
