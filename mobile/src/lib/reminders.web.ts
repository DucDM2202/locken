/**
 * Bản web (iPhone qua Safari): không có thông báo cục bộ hẹn giờ, và app không dùng push.
 * Giữ cùng API với reminders.ts để phần còn lại của app không phải rẽ nhánh.
 */
export const REMINDERS_SUPPORTED = false;
export async function isReminderEnabled() {
  return false;
}
export async function requestReminderPermission() {
  return false;
}
export async function askReminderPermissionOnce() {}
export async function setReminderEnabled(_on: boolean) {
  return false;
}
export async function cancelReminders() {}
export async function syncReminders(_checkedToday: boolean, _force = false) {}
