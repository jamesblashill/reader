import express from 'express';
import cors from 'cors';
import foldersRouter from './routes/folders';
import documentsRouter from './routes/documents';
import settingsRouter from './routes/settings';
import crosspointRouter from './routes/crosspoint';

// Initialize DB on startup
import './db';

const app = express();
const PORT = 3001;

app.use(cors());

app.use('/api/folders', express.json(), foldersRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/crosspoint', crosspointRouter);

app.listen(PORT, () => {
  console.log(`Reading server running at http://localhost:${PORT}`);
});
