import type { AlertButton } from "react-native";

/**
 * Bản web: Alert.alert của react-native-web không hiện gì, nên dùng hộp thoại của trình duyệt.
 * Một nút (hoặc không có): alert(). Có nút "cancel" + nút khác: confirm() → bấm OK chạy nút đầu tiên không phải cancel.
 * Nhiều lựa chọn không phải cancel: hỏi lần lượt từng lựa chọn.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  const text = message ? `${title}\n\n${message}` : title;
  const actions = (buttons ?? []).filter((b) => b.style !== "cancel");
  const cancel = (buttons ?? []).find((b) => b.style === "cancel");
  if (actions.length === 0 || (actions.length === 1 && !cancel)) {
    window.alert(text);
    actions[0]?.onPress?.();
    return;
  }
  for (const b of actions) {
    const q = actions.length === 1 ? text : `${text}\n\n${b.text}?`;
    if (window.confirm(q)) {
      b.onPress?.();
      return;
    }
  }
  cancel?.onPress?.();
}
