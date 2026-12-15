/**
 * /.well-known/assetlinks.json (rewrite trong next.config.ts).
 * Công khai có chủ đích: Android cần đọc file này mà không đăng nhập, để xác nhận
 * app và tên miền cùng một chủ. Không đọc dữ liệu người dùng nên không gọi lib/authz.ts.
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME?.trim();
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const body =
    pkg && fingerprints.length
      ? [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: { namespace: "android_app", package_name: pkg, sha256_cert_fingerprints: fingerprints },
          },
        ]
      : [];

  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
