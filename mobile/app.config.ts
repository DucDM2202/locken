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
    // App cần CAMERA, RECORD_AUDIO (voice note, tiếng video), POST_NOTIFICATIONS (nhắc học) + INTERNET. Chặn các quyền
    // thư viện tự kéo vào: không đọc thư viện ảnh, không dùng vân tay (Play sẽ hỏi lý do cho từng quyền)
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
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
  ios: {
    supportsTablet: false,
    bundleIdentifier: process.env.IOS_BUNDLE_ID ?? "app.streakly",
    buildNumber: process.env.IOS_BUILD_NUMBER ?? "1",
    // Chỉ dùng HTTPS chuẩn của hệ thống: khai báo để App Store Connect không hỏi lại mỗi bản build
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-image",
    ["expo-splash-screen", { image: "./assets/splash-icon.png", imageWidth: 160, backgroundColor: "#0b0b0b" }],
    [
      "expo-camera",
      {
        cameraPermission: "Streakly uses the camera so you can take a photo or a short video to check in your study.",
        microphonePermission: "Streakly records sound only while you record a voice note or a short video.",
        recordAudioAndroid: true,
        barcodeScannerEnabled: false,
      },
    ],
    [
      "expo-audio",
      {
        microphonePermission: "Streakly uses the microphone only while you record a voice note for a check-in.",
        // Voice note chỉ phát khi đang mở app: không cần foreground service (Play bắt giải trình)
        enableBackgroundPlayback: false,
        enableBackgroundRecording: false,
      },
    ],
    // Phát video check-in (≤ 5 giây) khi đang mở app: không phát nền, không PiP
    ["expo-video", { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    // Chỉ cho ảnh đại diện (bộ chọn ảnh hệ thống, không xin quyền đọc thư viện).
    // KHÔNG đặt microphonePermission: false: plugin sẽ chặn RECORD_AUDIO, hỏng voice note.
    ["expo-image-picker", { photosPermission: "Streakly lets you pick a profile picture from your photos." }],
    // Chỉ dùng thông báo cục bộ (nhắc học 21:00), không push → không cần FCM/google-services.json
    "expo-notifications",
    "./plugins/with-release-signing",
  ],
  // Web app cho iPhone (Safari → Thêm vào Màn hình chính), build bằng scripts/build-web-docker.sh.
  // Chạy dưới https://<server>/app: EXPO_BASE_URL=/app chỉ đặt lúc export web (native không dùng).
  web: {
    bundler: "metro",
    output: "single",
    name: "Streakly",
    shortName: "Streakly",
    lang: "en",
    themeColor: "#0b0b0b",
    backgroundColor: "#0b0b0b",
    description: "Daily study check-ins with your group.",
    favicon: "./assets/favicon.png",
  },
  experiments: { typedRoutes: true, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) },
  extra: { apiUrl },
});
