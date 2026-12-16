import * as SecureStore from "expo-secure-store";

/** Lưu khoá-giá trị nhỏ (token, lựa chọn của người dùng). Native: SecureStore; web: kv.web.ts */
export const kv = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
