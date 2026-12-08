# Code Review Bot Companion

Code Review Bot Companion is a web application in development that aims to help reviewers assess code changes against a consistent set of software quality criteria. The planned workflow combines automated findings with reviewer input.

## Project status

The project is an early prototype. The frontend currently provides a dashboard, demo review routes, and a backend connection indicator. The backend currently exposes a health-check endpoint. Code upload, repository integration, AI-generated findings, and review summaries are not implemented yet.

## Quality criteria

The planned review process covers these 13 criteria:

1. **Implementation** - Does the change meet its functional requirements?
2. **Efficiency** - Can it use time and system resources more effectively?
3. **Simplicity** - Does it avoid unnecessary complexity?
4. **Modularity** - Are responsibilities separated into clear, reusable parts?
5. **Bugs and errors** - Could the change cause incorrect results or runtime failures?
6. **Error handling** - Does it handle failures and edge cases appropriately?
7. **Testing** - Are the changes adequately tested and easy to test?
8. **Usability** - Is the change clear and easy for users or other developers to use?
9. **Documentation** - Are important behavior and decisions explained clearly?
10. **Ethics and transparency** - Is review feedback fair and understandable?
11. **Security** - Does the change avoid unsafe behavior and common security risks?
12. **Performance** - Does the change have an acceptable impact on speed and memory use?
13. **Readability** - Is the code easy to understand and maintain?

## Project structure

- `backend/` - Express API and its TypeScript configuration.
- `frontend/` - React application, routes, shared components, and Vite configuration.
- `README.md` - Project overview, setup, and development commands.

The frontend runs on port `5173` and proxies `/api` requests to the backend on port `3001`.

## Prerequisites

- Node.js and npm.

## Setup

Install dependencies from the repository root:

```sh
npm install
npm install --prefix backend
npm install --prefix frontend
```

The backend reads `PORT` and `CLIENT_URL` from its environment. Both variables have local defaults (`3001` and `http://localhost:5173`). To override them, create `backend/.env`:

```dotenv
PORT=3001
CLIENT_URL=http://localhost:5173
```

Keep local environment files out of version control.

## Run locally

From the repository root, start the frontend and backend together:

```sh
npm start
```

Open `http://localhost:5173` in a browser. The backend health endpoint is available at `http://localhost:3001/api/health`.

## Build and lint

Run the TypeScript and frontend production builds:

```sh
npm run build
```

Run ESLint for both applications:

```sh
npm run lint
```

## Frontend routes

- `/` - Dashboard with an entry point to the demo review.
- `/reviews/:reviewId` - Review workspace placeholder.
- `/reviews/:reviewId/summary` - Review summary placeholder.

The wildcard route redirects to the dashboard.

## Project team

- **Students:** Aviad Salama and Michael Bonder
- **Supervisor:** Nataly Levi
