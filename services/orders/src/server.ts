// Service orders (TypeScript / Express, compilé en CommonJS).
// Crée les commandes : demande le prix au catalog, écrit dans Postgres.
import express, { NextFunction, Request, Response } from 'express';
import { Pool } from 'pg';
import pino from 'pino';

const PORT = Number(process.env.PORT ?? 8080);
const CATALOG_URL = process.env.CATALOG_URL ?? 'http://catalog:5000';

const log = pino({ name: 'orders' });
const db = new Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgresql://shop:shop@postgres:5432/shop',
});

interface Product {
  id: number;
  name: string;
  price_cents: number;
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function fetchProduct(productId: number): Promise<Product> {
  const res = await fetch(`${CATALOG_URL}/products/${productId}`);
  if (res.status === 404) throw new HttpError(404, 'unknown product');
  if (!res.ok) throw new HttpError(502, `catalog answered ${res.status}`);
  return (await res.json()) as Product;
}

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/orders', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const productId = Number(req.body?.productId);
    const quantity = Number(req.body?.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpError(400, 'quantity must be a positive integer');
    }

    // Le prix fait foi côté catalog.
    const product = await fetchProduct(productId);
    const total = product.price_cents * quantity;

    const { rows } = await db.query<{ id: number }>(
      'INSERT INTO orders (product_id, quantity, total_cents) VALUES ($1, $2, $3) RETURNING id',
      [productId, quantity, total],
    );
    await db.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [quantity, productId]);

    log.info({ orderId: rows[0].id, productId, quantity, totalCents: total }, 'order created');
    res.status(201).json({ orderId: rows[0].id, totalCents: total });
  } catch (err) {
    next(err);
  }
});

app.get('/orders', async (_req, res, next) => {
  try {
    const { rows } = await db.query(
      'SELECT id, product_id, quantity, total_cents, created_at FROM orders ORDER BY id DESC LIMIT 20',
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  const status = err instanceof HttpError ? err.status : 500;
  log.error({ err, status }, 'request failed');
  res.status(status).json({ error: err.message });
});

app.listen(PORT, () => log.info({ port: PORT }, 'orders listening'));
