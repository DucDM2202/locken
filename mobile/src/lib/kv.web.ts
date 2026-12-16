/** Bản web: SecureStore không có trên trình duyệt, dùng localStorage (cùng origin với server). */
function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // Safari chế độ riêng tư cũ có thể chặn
  }
}

export const kv = {
  get: async (key: string) => store()?.getItem(key) ?? null,
  set: async (key: string, value: string) => store()?.setItem(key, value),
  remove: async (key: string) => store()?.removeItem(key),
};
