import postgres from "postgres";
import { runMigrations } from "../db/migrate";

const URL = process.env.TEST_DATABASE_URL ?? "postgres://locken:locken@localhost:5432/locken_test";

export default async function setup() {
  // Tạo database test nếu chưa có
  const u = new globalThis.URL(URL);
  const dbName = u.pathname.slice(1);
  u.pathname = "/postgres";
  const admin = postgres(u.toString(), { max: 1, onnotice: () => {} });
  const exists = await admin`select 1 from pg_database where datname = ${dbName}`;
  if (exists.length === 0) await admin.unsafe(`create database "${dbName}"`);
  await admin.end();

  await runMigrations(URL);
}
