# Code Review Bot Companion

[![CI](https://github.com/aviad-salama/code-review-bot-companion/actions/workflows/ci.yml/badge.svg)](https://github.com/aviad-salama/code-review-bot-companion/actions/workflows/ci.yml)

An interactive, Human-in-the-Loop AI companion designed to support human reviewers during code reviews. Instead of replacing human judgment, the system inspects full project codebases against 13 weighted software quality criteria, anchors every finding to exact file paths and line numbers, facilitates structured per-criterion discussions, and produces an exportable review summary.

## Prototype Features

- **Local Folder Ingestion and Smart Filtering:** Upload a local project folder directly from the browser. Generic pre-filtering automatically excludes dependency directories, lockfiles, stylesheets, generated UI boilerplate, and oversized files while extracting executable code cells from `.ipynb` notebooks.
- **3-Column File Coverage Audit:** Full transparency into every inspected file, budget-skipped file, and pre-filtered file with the exact exclusion reason.
- **13-Criteria AI Inspection:** Evaluates source code across 13 weighted quality criteria using structured JSON outputs with automatic line-number verification, model fallback, and request cancellation on client disconnect.
- **Weighted Quality Scoring:** Calculates a normalized `0–100` score across applicable criteria and recalculates dynamically as verdicts change during review.
- **Interactive Per-Criterion Chat and Debate:** Supports challenging a finding, raising a missed issue, or requesting clarification—with context-aware file loading, a 5-turn stopping guardrail, one-click agreement (`Agree with Bot`), and manual verdict override (`Override Verdict`).
- **Final Summary and Markdown Export:** Consolidates required action items, before/after discussion scores, and a full 13-criteria breakdown with one-click copy and `.md` download.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), React Router, TanStack Query
- **Backend:** Node.js, Express 5, TypeScript, Zod, Multer, Google GenAI SDK (`@google/genai`)
- **Testing & CI:** Vitest (`v8` coverage), Supertest, React Testing Library, MSW, Playwright (Chromium), GitHub Actions
- **Code Quality:** ESLint with Airbnb TypeScript rules enforced across both frontend and backend

## Testing & CI

The project includes a 4-layer automated test suite wired into GitHub Actions (`.github/workflows/ci.yml`) on every push and pull request:

1. **Backend Unit Tests (Vitest + `v8`):** Scoring normalization, file filtering, notebook extraction, preprocessing, finding validation, debate guardrails, Gemini client fallback/abort handling, Zod schemas, error middleware, and service logic.
2. **Backend API Integration Tests (Vitest + Supertest):** Full Express HTTP lifecycle (`createApp`) covering health checks, multipart JSON & SSE uploads, Multer/Zod validation, chat/accept/override endpoints, and global JSON error handling.
3. **Frontend Unit, Hooks & Component Tests (Vitest + jsdom + RTL + MSW):** Pure utilities, chunked SSE parsing, TanStack Query hooks, layout/breadcrumbs, Dashboard upload/filter flows, interactive Review flows, and Summary export.
4. **End-to-End Tests (Playwright / Chromium):** Full user journeys covering folder upload, SSE analysis, debate, verdict override, Markdown `.md` download verification, API error states, and unknown route redirects.

Run all checks from the repository root:

```bash
npm run lint           # ESLint (Airbnb + TypeScript Strict) across backend and frontend
npm run build          # TypeScript compile (backend) + Vite production build (frontend)
npm test               # Run all backend and frontend Vitest suites
npm run test:coverage  # Run tests with v8 code coverage reports
npm run test:e2e       # Run Playwright E2E tests in Chromium
```

## Project Structure

```text
code-review-bot-companion/
├── .github/
│   └── workflows/
│       └── ci.yml           # GitHub Actions CI (lint, build, coverage, Playwright E2E)
├── backend/
│   ├── src/
│   │   ├── agents/          # Ingestion, 13-criteria inspection, debate, scorer, Gemini client
│   │   ├── config/          # Domain constants and 13 weighted quality criteria
│   │   ├── controllers/     # Express request handlers and Zod validation schemas
│   │   ├── errors/          # Custom HTTP ServiceError class
│   │   ├── middleware/      # Multipart upload and global JSON error handling
│   │   ├── repositories/    # Review session store (in-memory for prototype)
│   │   ├── routes/          # Health and review API route definitions
│   │   ├── services/        # Business logic orchestration
│   │   ├── createApp.ts     # Express app factory (shared by server and Supertest)
│   │   └── app.ts           # Express server entry point
│   ├── tests/
│   │   ├── fixtures/        # Shared backend test data builders
│   │   ├── integration/     # Supertest API integration suites
│   │   └── unit/            # Vitest unit tests for agents, schemas, middleware, and services
│   ├── vitest.config.ts
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # Shared layout, breadcrumbs, and shadcn/ui primitives
│   │   ├── config/          # Domain constants and centralized TanStack Query keys
│   │   ├── hooks/           # API query and mutation hooks (+ tests)
│   │   ├── routes/          # Dashboard, Review, and Final Summary pages (+ tests)
│   │   ├── services/        # Typed fetch / SSE API clients (+ tests)
│   │   ├── test/            # MSW server, test setup, fixtures, and render helpers
│   │   ├── types/           # Frontend domain interfaces
│   │   └── utils/           # Folder pre-filtering, formatting, and Markdown export (+ tests)
│   └── vitest.config.ts
├── e2e/
│   ├── fixtures/            # Sample project folder used for browser upload tests
│   └── code-review-flow.spec.ts
├── playwright.config.ts
└── package.json             # Root scripts for running, linting, building, and testing both apps
```
