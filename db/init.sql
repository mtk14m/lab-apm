-- Schéma et données de départ de la boutique "Bits Shop".
CREATE TABLE products (
    id          SERIAL PRIMARY KEY,
    name        TEXT        NOT NULL,
    category    TEXT        NOT NULL,
    price_cents INTEGER     NOT NULL,
    stock       INTEGER     NOT NULL DEFAULT 100
);

CREATE TABLE orders (
    id          SERIAL PRIMARY KEY,
    product_id  INTEGER     NOT NULL REFERENCES products(id),
    quantity    INTEGER     NOT NULL,
    total_cents INTEGER     NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO products (name, category, price_cents, stock) VALUES
    ('Bits Plush',            'goodies',   2500, 120),
    ('Watchdog Mug',          'goodies',   1500, 300),
    ('Trace Hoodie',          'apparel',   6000,  80),
    ('Span Socks',            'apparel',   1200, 500),
    ('Flame Graph Poster',    'prints',    1800,  60),
    ('Sampling Sticker Pack', 'goodies',    500, 999),
    ('Agent Cap',             'apparel',   2200, 150),
    ('Retention Notebook',    'office',    1400, 200);
