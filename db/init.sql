CREATE TABLE items (
  id          serial PRIMARY KEY,
  name        text        NOT NULL,
  description text        NOT NULL DEFAULT '',
  category    text        NOT NULL,
  price_cents integer     NOT NULL,
  quantity    integer     NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX items_category_idx ON items (category);
CREATE INDEX items_name_idx ON items (name text_pattern_ops);

-- 100k deterministic rows across 12 categories.
INSERT INTO items (name, description, category, price_cents, quantity, created_at)
SELECT
  'item-' || lpad(g::text, 6, '0'),
  'Description for item ' || g || ' — ' || md5(g::text),
  (ARRAY['books','games','tools','garden','toys','music','sports','beauty','food','office','auto','pets'])[1 + (g % 12)],
  100 + ((g * 7919) % 99900),
  (g * 31) % 500,
  now() - ((g % 365) || ' days')::interval
FROM generate_series(1, 100000) AS g;

ANALYZE items;
