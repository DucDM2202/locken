// Next.js gọi register() một lần khi server khởi động
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.SKIP_MIGRATIONS === "1") return;
  const { runMigrations } = await import("./db/migrate");
  await runMigrations();
  console.log("[db] migrations up to date");
  const { startVideoRetention } = await import("./lib/video-retention");
  startVideoRetention();
}
