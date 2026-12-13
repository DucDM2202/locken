import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const g = globalThis as unknown as { __pg?: ReturnType<typeof postgres> };

// Một pool dùng chung cho cả process (tránh tạo lại khi hot reload)
const client =
  g.__pg ??
  postgres(process.env.DATABASE_URL ?? "postgres://localhost:5432/locken", {
    max: 10,
  });
if (process.env.NODE_ENV !== "production") g.__pg = client;

export const db = drizzle(client, { schema });
export type DB = typeof db;
