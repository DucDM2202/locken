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
