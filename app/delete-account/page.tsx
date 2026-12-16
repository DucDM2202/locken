import type { Metadata } from "next";
import { ContactEmail, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Delete your account · Streakly" };

export default function DeleteAccountInfoPage() {
  return (
    <LegalPage title="Delete your Streakly account">
      <h2>Delete it in the app</h2>
      <ol>
        <li>Open Streakly and sign in</li>
        <li>
          Go to the <b>Me</b> tab
        </li>
        <li>
          Scroll to the bottom, tap <b>Delete account</b> and enter your password to confirm
        </li>
      </ol>

      <h2>Can&apos;t get into the app?</h2>
      <p>
        Email <ContactEmail /> from your account&apos;s email address with the subject &quot;Delete account&quot;. We
        delete it within 7 days.
      </p>

      <h2>What gets deleted</h2>
      <ul>
        <li>Your account: email, name, password, sessions</li>
        <li>All of your photos, videos, voice notes, profile picture, captions, check-ins, comments, private messages, reactions and nudges</li>
        <li>Your membership in every group</li>
      </ul>
      <p>
        Data is removed from the server immediately. Old backups may keep it for up to <b>7 days</b> before they are
        deleted automatically. Nothing is kept longer than that.
      </p>
    </LegalPage>
  );
}
