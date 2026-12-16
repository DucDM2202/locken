import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { styles } from "@/components/ui";
import { colors } from "@/lib/theme";

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS báo là Mac nhưng có màn cảm ứng
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

/**
 * Mở bằng Safari trên iPhone mà chưa thêm vào Màn hình chính: hướng dẫn thêm trước rồi mới đăng nhập
 * (app trên Màn hình chính không dùng chung đăng nhập với tab Safari).
 */
export function InstallHint() {
  if (typeof window === "undefined" || isStandalone()) return null;
  const ios = isIos();
  return (
    <View style={[styles.card, { gap: 8, borderWidth: 1, borderColor: "#f5c51866" }]}>
      <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15 }}>📲 Install Streakly on your {ios ? "iPhone" : "phone"}</Text>
      {ios ? (
        <>
          <Text style={[styles.muted, { fontSize: 14 }]}>
            1. Make sure this page is open in <Text style={{ color: colors.text, fontWeight: "700" }}>Safari</Text>.
          </Text>
          <Text style={[styles.muted, { fontSize: 14 }]}>
            2. Tap Share <Ionicons name="share-outline" size={14} color={colors.text} /> at the bottom, then{" "}
            <Text style={{ color: colors.text, fontWeight: "700" }}>Add to Home Screen</Text>.
          </Text>
          <Text style={[styles.muted, { fontSize: 14 }]}>3. Open Streakly from your Home Screen and sign in there.</Text>
        </>
      ) : (
        <Text style={[styles.muted, { fontSize: 14 }]}>
          On Android, the Streakly app works best: download it from the Streakly website. You can also use your browser
          menu → Add to Home screen.
        </Text>
      )}
    </View>
  );
}
