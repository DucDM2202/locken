import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Streakly",
  description: "One photo a day: study together, keep the streak",
  icons: { icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }] },
};

export const viewport: Viewport = { themeColor: "#0b0b0b", colorScheme: "dark", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
