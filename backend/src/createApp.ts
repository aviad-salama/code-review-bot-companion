import cors from 'cors';
import express from 'express';
import type { Express } from 'express';
import { globalErrorHandler, notFoundHandler } from './middleware/index.js';
import apiRoutes from './routes/index.js';

/** Builds and configures the Express application without binding a network port. */
export function createApp(): Express {
  const app = express();

  app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  }));
  app.use(express.json({ limit: '10mb' }));

  app.use('/api', apiRoutes);
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
