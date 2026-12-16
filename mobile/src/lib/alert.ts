import { Alert, type AlertButton } from "react-native";

/** Hộp thoại xác nhận/thông báo. Native = Alert.alert; web (alert.web.ts) dùng confirm/alert của trình duyệt. */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  Alert.alert(title, message, buttons);
}
