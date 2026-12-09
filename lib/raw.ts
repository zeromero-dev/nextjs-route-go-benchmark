import type { Row } from "postgres";

// Drizzle replaces the shared postgres.js client's timestamp parsers, so raw
// queries get timestamps back as strings. Convert to Date so raw responses
// match the Drizzle and Go ones byte for byte.
export const toItem = (row: Row) => ({ ...row, createdAt: new Date(row.createdAt) });
