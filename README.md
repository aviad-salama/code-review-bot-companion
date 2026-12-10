# Code Review Bot Companion

An interactive, Human-in-the-Loop AI companion designed to support human reviewers during code reviews. Instead of replacing human judgment, the system inspects full project codebases against 13 weighted software quality criteria, anchors every finding to exact file paths and line numbers, facilitates structured per-criterion discussions, and produces an exportable review summary.

## Prototype Features

- **Local Folder Ingestion and Smart Filtering:** Upload a local project folder directly from the browser. Generic pre-filtering automatically excludes dependency directories, lockfiles, stylesheets, generated UI boilerplate, and oversized files while extracting executable code cells from `.ipynb` notebooks.
- **3-Column File Coverage Audit:** Full transparency into every inspected file, budget-skipped file, and pre-filtered file with the exact exclusion reason.
- **13-Criteria AI Inspection:** Evaluates source code across 13 weighted quality criteria using structured JSON outputs with automatic line-number verification and model fallback.
- **Weighted Quality Scoring:** Calculates a normalized `0–100` score across applicable criteria and recalculates dynamically as verdicts change during review.
- **Interactive Per-Criterion Chat and Debate:** Supports challenging a finding, raising a missed issue, or requesting clarification—with context-aware file loading, a 5-turn stopping guardrail, one-click agreement (`Agree with Bot`), and manual verdict override (`Override Verdict`).
- **Final Summary and Markdown Export:** Consolidates required action items, before/after discussion scores, and a full 13-criteria breakdown with one-click copy and `.md` download.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), React Router, TanStack Query
- **Backend:** Node.js, Express 5, TypeScript, Zod, Multer, Google GenAI SDK (`@google/genai`)
- **Code Quality:** ESLint with Airbnb TypeScript rules enforced across both frontend and backend

## Project Structure

```text
code-review-bot-companion/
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
│   │   └── app.ts           # Express server entry point
│   └── .env.example
├── frontend/
│   └── src/
│       ├── components/      # Shared layout, breadcrumbs, and shadcn/ui primitives
│       ├── config/          # Domain constants and centralized TanStack Query keys
│       ├── hooks/           # API query and mutation hooks
│       ├── routes/          # Dashboard, Review, and Final Summary pages
│       ├── services/        # Typed fetch API clients
│       ├── types/           # Frontend domain interfaces
│       └── utils/           # Folder pre-filtering, formatting, and Markdown export
└── package.json             # Root scripts for running, linting, and building both apps