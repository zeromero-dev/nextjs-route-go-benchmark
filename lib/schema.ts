import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// Mirrors db/init.sql. The Go side uses the same table via plain SQL.
export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull(),
    priceCents: integer("price_cents").notNull(),
    quantity: integer("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("items_category_idx").on(t.category)],
);

export type Item = typeof items.$inferSelect;
