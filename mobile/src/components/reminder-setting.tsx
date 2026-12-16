import { showAlert } from "@/lib/alert";
import { useEffect, useState } from "react";
import { Linking, Switch, Text, View } from "react-native";
import { isReminderEnabled, setReminderEnabled, syncReminders } from "@/lib/reminders";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { styles } from "./ui";

/** Bật/tắt nhắc học 21:00 (thông báo cục bộ). */
export function ReminderSetting() {
  const { me } = useSession();
  const [on, setOn] = useState<boolean | null>(null);

  useEffect(() => {
    void isReminderEnabled().then(setOn);
  }, []);

  async function toggle(next: boolean) {
    setOn(next);
    const granted = await setReminderEnabled(next);
    if (next && !granted) {
      showAlert("Notifications are off", "Allow notifications for Streakly in Settings to get reminders.", [
        { text: "Cancel", style: "cancel" },
        { text: "Open Settings", onPress: () => Linking.openSettings() },
      ]);
    }
    await syncReminders(me?.checkedToday ?? false, true);
  }

  return (
    <View style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 12 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.text, fontWeight: "600" }}>Evening reminder</Text>
        <Text style={[styles.muted, { fontSize: 13 }]}>A notification at 9 PM if you haven&apos;t checked in yet.</Text>
      </View>
      <Switch
        value={!!on}
        disabled={on === null}
        onValueChange={(v) => void toggle(v)}
        trackColor={{ true: colors.primary, false: colors.secondary }}
        thumbColor="#fff"
      />
    </View>
  );
}
