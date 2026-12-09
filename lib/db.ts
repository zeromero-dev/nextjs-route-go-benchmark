import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Same pool size as the Go side (internal/db) so both runtimes get the same
// number of database connections.
const poolSize = Number(process.env.DB_POOL_SIZE) || 10;

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

// Reuse one client across dev hot reloads.
export const sql =
  globalForDb.sql ??
  postgres(process.env.DATABASE_URL ?? "postgres://bench:bench@localhost:5433/bench", {
    max: poolSize,
  });
globalForDb.sql = sql;

export const db = drizzle({ client: sql, schema });
