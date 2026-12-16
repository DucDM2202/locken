import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/lib/theme";

/** "X nudged you": hiện khi hôm nay chưa học và có bạn chọc. Bấm để mở Camera. */
export function NudgeBanner({ onCamera = false }: { onCamera?: boolean }) {
  const { me } = useSession();
  const list = me?.nudges ?? [];
  if (!me || me.checkedToday || list.length === 0) return null;

  const first = list[0].fromName;
  const who = list.length === 1 ? first : `${first} and ${list.length - 1} other${list.length > 2 ? "s" : ""}`;
  return (
    <Pressable
      disabled={onCamera}
      onPress={() => router.navigate("/camera")}
      style={({ pressed }) => [
        { backgroundColor: "#f5c51826", borderColor: "#f5c51866", borderWidth: 1, borderRadius: radius.lg, padding: 12 },
        pressed && { opacity: 0.85 },
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ fontSize: 22 }}>👉</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "700" }}>{who} nudged you</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            {onCamera ? "Snap a study photo to keep your streak." : "Tap to check in and keep your streak."}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}
