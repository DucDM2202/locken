import Link from "next/link";
import { playStoreUrl } from "@/components/legal";

/** Trang chủ của server: chỉ giới thiệu và dẫn tới app. Mọi tính năng nằm trong app điện thoại. */
export default function Home() {
  const play = playStoreUrl();
  return (
    <main className="center">
      <div className="logo">📸</div>
      <h1>Streakly</h1>
      <p>One live photo a day as proof you studied, any subject. Your whole group sees it and keeps the streak together.</p>
      {play && (
        <a className="button" href={play}>
          Get it on Google Play
        </a>
      )}
      <p className="small" style={{ marginTop: 40 }}>
        <Link href="/privacy">Privacy Policy</Link> · <Link href="/delete-account">Delete account</Link>
      </p>
    </main>
  );
}
