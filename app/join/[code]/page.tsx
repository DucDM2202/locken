import type { Metadata } from "next";
import { ApkButton, apkUrl, IphoneButton, playStoreUrl, webAppUrl } from "@/components/legal";
import { normalizeInviteCode } from "@/lib/invite";

export const metadata: Metadata = { title: "Group invite · Streakly" };

/**
 * Link mời https://<server>/join/CODE. Máy đã cài app thì Android mở thẳng app (App Links);
 * trang này chỉ hiện khi chưa cài. Không đọc database: không lộ gì về nhóm cho người lạ.
 */
export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const code = normalizeInviteCode((await params).code);
  const play = playStoreUrl();
  const apk = apkUrl();
  const web = webAppUrl();
  return (
    <main className="center">
      <div className="logo">📚</div>
      <h1>You&apos;re invited to a study group on Streakly</h1>
      <p>Install Streakly, sign up, then open this link again (or enter the invite code below in the app).</p>
      <div className="code">{code}</div>
      <a className="button" href={`streakly://join/${code}`}>
        Open in the app
      </a>
      {play && (
        <a className="button secondary" href={play}>
          Get it on Google Play
        </a>
      )}
      {apk && <ApkButton href={apk} secondary />}
      {web && <IphoneButton href={`${web}/join/${code}`} />}
    </main>
  );
}
