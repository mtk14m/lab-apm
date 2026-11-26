// Service gateway (TypeScript / Express).
// Point d'entrée de la boutique : sert la page web et relaie vers catalog et orders.
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import pino from 'pino';

const PORT = Number(process.env.PORT ?? 3000);
const CATALOG_URL = process.env.CATALOG_URL ?? 'http://catalog:5000';
const ORDERS_URL = process.env.ORDERS_URL ?? 'http://orders:8080';

const log = pino({ name: 'gateway' });
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Relaie la réponse amont telle quelle (statut + corps JSON).
async function relay(res: Response, upstream: globalThis.Response) {
  const body = await upstream.json();
  res.status(upstream.status).json(body);
}

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/products', async (_req, res, next) => {
  try {
    await relay(res, await fetch(`${CATALOG_URL}/products`));
  } catch (err) {
    next(err);
  }
});

app.post('/api/checkout', async (req, res, next) => {
  try {
    const upstream = await fetch(`${ORDERS_URL}/orders`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    log.info({ status: upstream.status }, 'checkout forwarded to orders');
    await relay(res, upstream);
  } catch (err) {
    next(err);
  }
});

app.get('/api/orders', async (_req, res, next) => {
  try {
    await relay(res, await fetch(`${ORDERS_URL}/orders`));
  } catch (err) {
    next(err);
  }
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  log.error({ err }, 'request failed');
  res.status(502).json({ error: err.message });
});

app.listen(PORT, () => log.info({ port: PORT }, 'gateway listening'));
