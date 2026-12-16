import Link from "next/link";
import { connection } from "next/server";
import { ApkButton, apkUrl, IphoneButton, playStoreUrl, webAppUrl } from "@/components/legal";

/** Trang chủ của server: chỉ giới thiệu và dẫn tới app. Mọi tính năng nằm trong app điện thoại. */
export default async function Home() {
  // Đọc biến môi trường lúc chạy (không render sẵn lúc build, khi .env chưa có)
  await connection();
  const play = playStoreUrl();
  const apk = apkUrl();
  const web = webAppUrl();
  return (
    <main className="center">
      <div className="logo">📸</div>
      <h1>Streakly</h1>
      <p>One live photo or 5-second video a day as proof you studied, any subject. Your whole group sees it and keeps the streak together.</p>
      {play && (
        <a className="button" href={play}>
          Get it on Google Play
        </a>
      )}
      {apk && <ApkButton href={apk} secondary={!!play} />}
      {web && <IphoneButton href={`${web}/`} />}
      <p className="small" style={{ marginTop: 40 }}>
        <Link href="/privacy">Privacy Policy</Link> · <Link href="/delete-account">Delete account</Link>
      </p>
    </main>
  );
}
