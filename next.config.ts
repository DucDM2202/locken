import type { NextConfig } from "next";

// Server chỉ còn là backend API cho app điện thoại + vài trang công khai
const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["sharp"],
  async rewrites() {
    // Digital Asset Links: cho link mời https://<server>/join/... mở thẳng app Android
    return [{ source: "/.well-known/assetlinks.json", destination: "/api/assetlinks" }];
  },
};

export default nextConfig;
