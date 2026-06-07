import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { errorHandler, notFound } from './middleware/errorHandler.js';
import { startExpiryWorker } from './services/expiryWorker.js';

import authRoutes from './routes/auth.js';
import feedRoutes from './routes/feed.js';
import listingsRoutes from './routes/listings.js';
import reactionsRoutes from './routes/reactions.js';
import claimsRoutes from './routes/claims.js';
import imagesRoutes from './routes/images.js';
import usersRoutes from './routes/users.js';
import dropzoneRoutes from './routes/dropzone.js';
import donationsRoutes from './routes/donations.js';

const app = express();

app.set('trust proxy', 1); // behind Railway's proxy; needed for correct req.ip + rate limiting
app.use(helmet());
app.use(cors()); // open for the mobile client; tighten origins if a web client appears
app.use(express.json({ limit: '1mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Health check (Railway pings this — keep it dependency-free and fast).
app.get('/health', (_req, res) => res.json({ ok: true, service: 'dumped-backend' }));

// Routes
app.use('/auth', authRoutes);
app.use('/feed', feedRoutes);
app.use('/listings', listingsRoutes);
app.use('/reactions', reactionsRoutes);
app.use('/claims', claimsRoutes);
app.use('/images', imagesRoutes);
app.use('/users', usersRoutes);
app.use('/dropzone', dropzoneRoutes);
app.use('/donations', donationsRoutes);

// 404 + central error handler (must be last).
app.use(notFound);
app.use(errorHandler);

// Background jobs.
startExpiryWorker();

// Bind the injected PORT (Railway) — never hardcode (see docs/agents/deployment.md).
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`[dumped-backend] listening on :${PORT} (${process.env.NODE_ENV || 'development'})`);
});

// Last-resort safety nets so a stray rejection never silently kills the process.
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

export default app;
