import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Cấu hình qua biến môi trường (file mobile/.env):
 *   EXPO_PUBLIC_API_URL  địa chỉ server, vd. https://study.tenban.com (dev: http://<IP máy Mac>:3000)
 *   ANDROID_PACKAGE      package name trên Google Play (không đổi được sau khi đã phát hành)
 *   ANDROID_VERSION_CODE tăng mỗi lần upload bản mới lên Play
 */
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3000";
const host = new URL(apiUrl).host;
const isHttps = apiUrl.startsWith("https://");

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Streakly",
  slug: "streakly",
  version: "1.0.0",
  scheme: "streakly",
  orientation: "portrait",
  userInterfaceStyle: "dark",
  backgroundColor: "#0b0b0b",
  icon: "./assets/icon.png",
  android: {
    package: process.env.ANDROID_PACKAGE ?? "app.streakly",
    versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
    adaptiveIcon: {
      backgroundColor: "#0b0b0b",
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    // App chỉ cần CAMERA + INTERNET. Chặn các quyền thư viện tự kéo vào: không đọc thư viện ảnh,
    // không ghi âm, không dùng vân tay (Play sẽ hỏi lý do cho từng quyền này)
    blockedPermissions: [
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.USE_BIOMETRIC",
      "android.permission.USE_FINGERPRINT",
    ],
    predictiveBackGestureEnabled: false,
    // Bấm link mời https://<server>/join/... thì mở thẳng app (cần assetlinks.json trên server)
    intentFilters: isHttps
      ? [
          {
            action: "VIEW",
            autoVerify: true,
            data: [{ scheme: "https", host, pathPrefix: "/join" }],
            category: ["BROWSABLE", "DEFAULT"],
          },
        ]
      : [],
  },
  ios: { supportsTablet: false, bundleIdentifier: process.env.IOS_BUNDLE_ID ?? "app.streakly" },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-image",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 160, backgroundColor: "#0b0b0b" }],
    [
      "expo-camera",
      {
        cameraPermission: "Streakly uses the camera so you can take a photo to check in your study.",
        recordAudioAndroid: false,
        barcodeScannerEnabled: false,
      },
    ],
    "./plugins/with-release-signing",
  ],
  experiments: { typedRoutes: true },
  extra: { apiUrl },
});
