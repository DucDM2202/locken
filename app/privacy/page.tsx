import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy Policy · Streakly" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>Last updated: December 15, 2026.</p>
      <p>
        Streakly is an app for small groups (2–10 people) to check in their daily study with one live photo. The app
        runs on its operator&apos;s own server and uses no third-party advertising or analytics services.
      </p>

      <h2>Data we store</h2>
      <ul>
        <li>
          <b>Account:</b> email, display name, password (stored only as a hash that nobody can read). If you sign in
          with Google: your email, name and Google account ID.
        </li>
        <li>
          <b>Check-ins:</b> the photos you take, captions, skill, minutes studied, and when the photo was taken.
        </li>
        <li>
          <b>Interactions:</b> the emoji reactions you send and the groups you join.
        </li>
        <li>
          <b>Sessions:</b> the IP address and browser/device information of each session, to keep you signed in and
          prevent abuse.
        </li>
      </ul>

      <h2>Camera</h2>
      <p>
        The app turns on the camera only when you open the capture screen, and uploads a photo only when you tap Send.
        The app never reads your photo library.
      </p>

      <h2>Who can see your data</h2>
      <p>
        Your photos and check-ins are visible only to members of the groups you are in. Photos are not public on the
        Internet: every time a photo is viewed, the server checks that the viewer shares a group with you. We{" "}
        <b>do not sell or share</b> your data with third parties and do not use it for advertising.
      </p>

      <h2>Security and retention</h2>
      <p>
        Data is transferred over HTTPS and stored on the app operator&apos;s server. Backups are kept for at most 7 days
        and then deleted automatically.
      </p>

      <h2>Deleting your account and data</h2>
      <p>
        You can delete your account at any time in the app: <b>Me → Delete account</b>. Your account and all of your
        photos, check-ins and reactions are removed from the server immediately; old backups expire within 7 days. See
        also the <Link href="/delete-account">account deletion guide</Link>.
      </p>

      <h2>Children</h2>
      <p>The app is not intended for children under 13.</p>

      <h2>Contact</h2>
      <p>
        Questions about your data: <ContactEmail />.
      </p>
    </LegalPage>
  );
}
