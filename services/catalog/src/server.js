// Service catalog (JavaScript ESM / Fastify).
// Expose le catalogue produits : lit Postgres, met en cache dans Redis.
import Fastify from 'fastify';
import pg from 'pg';
import Redis from 'ioredis';

const PORT = Number(process.env.PORT ?? 5000);
const CACHE_TTL_SECONDS = Number(process.env.CACHE_TTL_SECONDS ?? 30);

const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgresql://shop:shop@postgres:5432/shop',
});
const cache = new Redis(process.env.REDIS_URL ?? 'redis://redis:6379/0');

const app = Fastify({ logger: true });

app.get('/health', async () => ({ status: 'ok' }));

app.get('/products', async () => {
  const cached = await cache.get('products:all');
  if (cached) return JSON.parse(cached);

  const { rows } = await db.query(
    'SELECT id, name, category, price_cents, stock FROM products ORDER BY id',
  );
  await cache.setex('products:all', CACHE_TTL_SECONDS, JSON.stringify(rows));
  app.log.info({ count: rows.length }, 'catalog loaded from database');
  return rows;
});

app.get('/products/:id', async (request, reply) => {
  const id = Number(request.params.id);
  const key = `products:${id}`;

  const cached = await cache.get(key);
  if (cached) return JSON.parse(cached);

  const { rows } = await db.query(
    'SELECT id, name, category, price_cents, stock FROM products WHERE id = $1',
    [id],
  );
  if (rows.length === 0) {
    request.log.warn({ productId: id }, 'product not found');
    return reply.code(404).send({ error: 'product not found' });
  }
  await cache.setex(key, CACHE_TTL_SECONDS, JSON.stringify(rows[0]));
  return rows[0];
});

app.listen({ host: '0.0.0.0', port: PORT });
