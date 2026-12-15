import Constants from "expo-constants";

/** Địa chỉ server, không có dấu / ở cuối. Đặt bằng EXPO_PUBLIC_API_URL trong mobile/.env */
export const API_URL: string = (
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  "http://localhost:3000"
).replace(/\/+$/, "");
