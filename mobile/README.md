# Streakly — app Android (Expo / React Native)

App native gọi cùng API với web app trên server (`EXPO_PUBLIC_API_URL`). Đăng nhập bằng
token (plugin `bearer` của Better Auth), lưu trong Android Keystore (`expo-secure-store`).
Ảnh vẫn chỉ tải qua `/api/photos/:id` sau khi server kiểm tra quyền.

```
src/app/            màn hình (Expo Router)
  (tabs)/           Feed · Lịch · Camera · Tôi
  login, signup     đăng nhập
  groups/new        tạo / vào nhóm bằng mã
  join/[code]       mở từ link mời https://<server>/join/CODE
src/lib/            api.ts (gọi API + token), session.tsx, use-group-events.ts (SSE realtime)
src/components/     ui, ảnh, thẻ feed, chọn nhóm
plugins/            config plugin ký bản release bằng khoá upload
credentials/        khoá upload (KHÔNG commit, sao lưu riêng)
```

## Cấu hình

Tạo `mobile/.env`:

```
EXPO_PUBLIC_API_URL=https://study.tenban.com   # server đã deploy
ANDROID_PACKAGE=vn.tenban.streakly           # KHÔNG đổi được sau khi lên Google Play
ANDROID_VERSION_CODE=1                          # tăng mỗi lần upload bản mới
```

## Chạy thử trên điện thoại Android

**Cách nhanh (Expo Go):** cài app *Expo Go* từ Play Store. Đặt `EXPO_PUBLIC_API_URL=http://<IP máy Mac>:3000`
(cùng Wi-Fi với điện thoại, web chạy `npm run dev` ở thư mục gốc), rồi:

```bash
cd mobile && npx expo start      # quét mã QR bằng Expo Go
```

**Bản cài đặt thật (APK):** cắm điện thoại (đã bật Gỡ lỗi USB):

```bash
cd mobile
npm run build:apk                                  # cần EXPO_PUBLIC_API_URL là https
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Bản release chỉ gọi được server **https** (Android chặn http). Chưa có server thì dùng tunnel:
`cloudflared tunnel --url http://localhost:3000` rồi đặt URL tunnel vào `EXPO_PUBLIC_API_URL`.

### Không có Node/Android SDK trên máy (vd. trên VPS): dùng Docker

```bash
mobile/scripts/build-apk-docker.sh   # APK cho cả máy 32-bit (armeabi-v7a) và 64-bit → /root/android-build/Streakly.apk
mobile/scripts/dev-server.sh         # Expo Go: Metro ở 127.0.0.1:8081, cần nginx + https trỏ vào (EXPO_PACKAGER_PROXY_URL)
mobile/scripts/build-web-docker.sh   # Web app cho iPhone → /var/www/streakly-web/app (nginx phục vụ ở /app)
```

Build lần đầu ~20 phút và ~8 GB đĩa (SDK, cache Gradle trong `ANDROID_BUILD_DIR`, mặc định `/root/android-build`).
`dev-server.sh` dùng lại `node_modules` của lần build đó. Nhớ tăng `ANDROID_VERSION_CODE` mỗi bản mới.

## Build để đưa lên Google Play

```bash
cd mobile
npm run build:aab        # → android/app/build/outputs/bundle/release/app-release.aab
```

Cần JDK 17+ và Android SDK (`ANDROID_HOME`, vd. `/opt/homebrew/share/android-commandlinetools`).
Thư mục `android/` do `expo prebuild` sinh ra, không sửa tay và không commit.

### Khoá ký

`credentials/upload-key.jks` + `credentials/keystore.properties`. Sao lưu cả hai vào trình quản lý mật khẩu.
In SHA-256 của khoá:

```bash
keytool -list -v -keystore credentials/upload-key.jks -alias upload | grep SHA256
```

### Link mời mở thẳng app (App Links)

Trên server, thêm vào `.env` rồi `./deploy.sh`:

```
ANDROID_PACKAGE_NAME=<giống ANDROID_PACKAGE>
ANDROID_CERT_SHA256=<SHA-256 khoá upload>,<SHA-256 khoá App signing trong Play Console>
```

### Play Console

1. Tạo ứng dụng → **Kiểm thử nội bộ**: upload `.aab`, thêm email người thử.
2. **Nội dung ứng dụng**:
   - Chính sách quyền riêng tư: `https://<server>/privacy`
   - Quyền truy cập ứng dụng: đưa cho Google **một tài khoản thử đã ở sẵn trong một nhóm**
   - An toàn dữ liệu: email, tên, ảnh, nội dung người dùng tạo; mã hoá khi truyền; không chia sẻ; cho xoá
     tài khoản trong app và qua `https://<server>/delete-account`
   - Quyền camera: chỉ để chụp ảnh check-in
3. **Trang cửa hàng**: [store/icon-512.png](store/icon-512.png),
   [store/feature-graphic-1024x500.png](store/feature-graphic-1024x500.png), ≥ 2 ảnh chụp màn hình.
4. Tài khoản nhà phát triển cá nhân mới phải **kiểm thử kín ≥ 12 người trong 14 ngày** trước khi phát hành
   chính thức (quy định có thể thay đổi, xem trong Play Console).

## Kiểm tra code

```bash
npx tsc --noEmit
npx expo-doctor     # cảnh báo "trùng react" là do web app ở thư mục cha; Metro chỉ dùng bản trong mobile/
```

## Web app cho iPhone

Không có tài khoản Apple Developer thì iPhone dùng bản web: cùng code, `npx expo export -p web` với
`EXPO_BASE_URL=/app`, phục vụ tĩnh ở `https://<server>/app` (cùng origin với API: đăng nhập bằng cookie,
ảnh/video/voice tải bằng cookie). Người dùng mở trong Safari → Chia sẻ → Thêm vào Màn hình chính, rồi
đăng nhập trong app vừa thêm (không dùng chung phiên với tab Safari).

Khác app native: không có nhắc học 21:00 (web không hẹn giờ thông báo, app không dùng push); camera và
ghi âm dùng API trình duyệt (Safari iOS 15+ ghi mp4, server nhận); chọn ảnh đại diện không có bước cắt vuông.

