export interface CriterionDefinition {
  id: string;
  name: string;
  weight: number;
  description: string;
}

export const QUALITY_CRITERIA: CriterionDefinition[] = [
  {
    id: 'implementation',
    name: 'Implementation',
    weight: 12,
    description: 'Verifies that the code accurately fulfills functional requirements and intended logic.',
  },
  {
    id: 'bugs_and_errors',
    name: 'Bugs and Logical Errors',
    weight: 12,
    description: 'Detects logical flaws, edge-case failures, null/undefined dereferences, and off-by-one bugs.',
  },
  {
    id: 'security',
    name: 'Security Vulnerabilities',
    weight: 12,
    description: 'Identifies injection risks, exposed secrets, missing auth checks, and unsafe data handling.',
  },
  {
    id: 'error_handling',
    name: 'Error Handling',
    weight: 8,
    description: 'Evaluates try/catch usage, graceful failure paths, input validation, and meaningful error messages.',
  },
  {
    id: 'efficiency',
    name: 'Efficiency',
    weight: 8,
    description: 'Checks algorithmic complexity (time/space), redundant loops, and unnecessary data transformations.',
  },
  {
    id: 'performance',
    name: 'Runtime Performance',
    weight: 8,
    description: 'Evaluates I/O bottlenecks, N+1 queries, memory leaks, and blocking operations.',
  },
  {
    id: 'modularity',
    name: 'Modularity',
    weight: 8,
    description: 'Assesses separation of concerns, single responsibility, cohesion, and coupling across files/functions.',
  },
  {
    id: 'testing',
    name: 'Testing Adequacy',
    weight: 8,
    description: 'Checks presence, coverage, and quality of unit/integration tests and testability of the code.',
  },
  {
    id: 'readability',
    name: 'Readability',
    weight: 6,
    description: 'Evaluates clear naming conventions, consistent formatting, function length, and code clarity.',
  },
  {
    id: 'simplicity',
    name: 'Simplicity',
    weight: 6,
    description: 'Identifies over-engineering, deeply nested conditionals, and unnecessary abstractions.',
  },
  {
    id: 'documentation',
    name: 'Documentation',
    weight: 4,
    description: 'Checks clarity and accuracy of comments, docstrings, type annotations, and README/usage notes.',
  },
  {
    id: 'usability',
    name: 'Usability',
    weight: 4,
    description: 'Evaluates API ergonomics, CLI/UI clarity, intuitive interfaces, and helpful user feedback.',
  },
  {
    id: 'ethics_and_transparency',
    name: 'Ethics and Transparency',
    weight: 4,
    description: 'Checks for algorithmic bias, dark patterns, hidden data collection, and transparent AI/data usage.',
  },
];
