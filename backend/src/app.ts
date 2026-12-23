/** Configures middleware and starts the Express API server. */
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { globalErrorHandler, notFoundHandler } from './middleware/index.js';
import apiRoutes from './routes/index.js';

// Load environment variables before reading the server configuration.
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

app.use('/api', apiRoutes);
app.use(notFoundHandler);
app.use(globalErrorHandler);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});