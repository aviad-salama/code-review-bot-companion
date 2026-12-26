/** Loads environment configuration and starts the HTTP API server. */
import dotenv from 'dotenv';
import { createApp } from './createApp.js';

// Load environment variables before reading server configuration.
dotenv.config();

const app = createApp();
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
