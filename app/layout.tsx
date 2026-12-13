import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import { RegisterSW } from "@/components/register-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyLocket",
  description: "Mỗi ngày một ảnh: cả nhóm cùng học tiếng Anh",
  applicationName: "StudyLocket",
  appleWebApp: { capable: true, title: "StudyLocket", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className="dark h-full antialiased">
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
        <RegisterSW />
      </body>
    </html>
  );
}
