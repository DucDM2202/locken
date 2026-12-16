import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy Policy · Streakly" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>Last updated: December 16, 2026.</p>
      <p>
        Streakly is an app for small groups (2–10 people) to check in their daily study with one live photo. The app
        runs on its operator&apos;s own server and uses no third-party advertising or analytics services.
      </p>

      <h2>Data we store</h2>
      <ul>
        <li>
          <b>Account:</b> email, display name, profile picture (if you set one), password (stored only as a hash that
          nobody can read). If you sign in with Google: your email, name and Google account ID.
        </li>
        <li>
          <b>Check-ins:</b> the photos or short videos (up to 5 seconds, with sound) you take, captions, skill,
          minutes studied, optional voice notes, and when they were taken.
        </li>
        <li>
          <b>Interactions:</b> the emoji reactions and comments you post, the private messages you send to group
          members, the groups you join, and the nudges you send.
        </li>
        <li>
          <b>Sessions:</b> the IP address and browser/device information of each session, to keep you signed in and
          prevent abuse.
        </li>
      </ul>

      <h2>Camera, photos and microphone</h2>
      <p>
        The app turns on the camera only when you open the capture screen, and uploads a photo or video only when you
        tap Send. Check-in photos and videos can only be taken with the camera, never picked from your library. The only exception is your
        profile picture: you can pick one image with the system photo picker, which gives the app access to that one
        image only; the app does not ask for permission to read your photo library. The microphone is used only while
        you record a voice note or a video for a check-in, and the recording is uploaded only if you send it.
      </p>

      <h2>Notifications</h2>
      <p>
        If you allow notifications, the app schedules a study reminder on your device at 9 PM. Reminders are created on
        your phone; no push notification service is used.
      </p>

      <h2>Who can see your data</h2>
      <p>
        Your photos, voice notes, check-ins, comments and profile picture are visible only to members of the groups
        you are in. Private messages are visible only to you and the person you send them to. Nothing is public on the
        Internet: every time something is opened, the server checks that the viewer shares a group with you. We{" "}
        <b>do not sell or share</b> your data with third parties and do not use it for advertising.
      </p>

      <h2>Security and retention</h2>
      <p>
        Data is transferred over HTTPS and stored on the app operator&apos;s server. Check-in videos are deleted
        automatically after 30 days; the cover photo of the video stays. Backups are kept for at most 7 days and then
        deleted automatically.
      </p>

      <h2>Deleting your account and data</h2>
      <p>
        You can delete your account at any time in the app: <b>Me → Delete account</b>. Your account and all of your
        photos, videos, voice notes, profile picture, check-ins, comments, messages, reactions and nudges are removed from the server immediately; old backups expire within 7 days. See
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
