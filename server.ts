import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { paymentRouter } from './src/server/paymentRoutes';
import { danaWebhookRouter } from './src/server/danaWebhookRoutes';
import { battleRoyaleRouter } from './src/server/battleRoyaleRoutes';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProd = process.env.NODE_ENV === 'production';

  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Dedicated DANA payment webhook & API routes
  app.use('/api/payments/dana', danaWebhookRouter);

  // General payments API routes
  app.use('/api/payments', paymentRouter);

  // Authoritative Battle Royale Ranked API routes
  app.use('/api/br', battleRoyaleRouter);

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  if (!isProd) {
    // Development mode: mount Vite dev server middlewares
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production mode: serve built static files from dist
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    // Server running on port 3000
    console.log(`[Chroma Strike 3D Server] listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
