import Link from "next/link";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main>
      <Link href="/">← Streakly</Link>
      <h1>{title}</h1>
      {children}
    </main>
  );
}

export function ContactEmail() {
  const email = process.env.CONTACT_EMAIL;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <span>the group admin</span>;
}

/** Link tải app trên Google Play (PLAY_STORE_URL), để trống thì không hiện */
export const playStoreUrl = () => process.env.PLAY_STORE_URL?.trim() || null;
/** Link tải APK trực tiếp (cài ngoài Play, cho nhóm bạn dùng thử); để trống thì ẩn nút. */
export const apkUrl = () => process.env.ANDROID_APK_URL?.trim() || null;
/** Web app cho iPhone (Safari → Thêm vào Màn hình chính), vd. https://<server>/app; để trống thì ẩn nút. */
export const webAppUrl = () => process.env.WEB_APP_URL?.trim().replace(/\/+$/, "") || null;

/** Nút mở web app + nhắc 2 bước bắt buộc trên iPhone (Safari, Thêm vào Màn hình chính) */
export function IphoneButton({ href }: { href: string }) {
  return (
    <>
      <a className="button secondary" href={href}>
        Use on iPhone
      </a>
      <p className="small">
        Open it in Safari, tap Share → Add to Home Screen, then open Streakly from your Home Screen and sign in.
      </p>
    </>
  );
}

/** Nút tải APK + dặn bước "cho phép cài app không rõ nguồn" mà Android sẽ hỏi */
export function ApkButton({ href, secondary }: { href: string; secondary?: boolean }) {
  return (
    <>
      <a className={secondary ? "button secondary" : "button"} href={href}>
        Download for Android
      </a>
      <p className="small">
        When Android asks, allow installing apps from your browser, then tap Install. Not available on iPhone yet.
      </p>
    </>
  );
}
