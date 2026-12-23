# Frontend

The frontend is a React application built with Vite. It contains the dashboard, review routes, shared layout, and API health indicator.

## Development

From the repository root, install all project dependencies by following the setup instructions in the [project README](../README.md). Then start both applications:

```sh
npm start
```

Vite serves the frontend at `http://localhost:5173` and proxies `/api` requests to `http://localhost:3001`. Start the backend with `npm run start:backend` if you only need the API.

## Build and lint

Run these commands from the repository root:

```sh
npm run build:frontend
npm run lint:frontend
```

The app's current routes and implementation status are described in the [project README](../README.md).
