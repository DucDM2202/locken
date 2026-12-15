import { Text, View } from "react-native";

const COLORS = ["#e11d48cc", "#f59e0bcc", "#10b981cc", "#0ea5e9cc", "#8b5cf6cc", "#ec4899cc", "#14b8a6cc", "#f97316cc"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, id, size = 36 }: { name: string; id?: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: COLORS[hash(id ?? name) % COLORS.length],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "white", fontWeight: "700", fontSize: size * 0.4 }}>
        {name.trim().charAt(0).toUpperCase() || "?"}
      </Text>
    </View>
  );
}
