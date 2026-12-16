import { Image } from "expo-image";
import { useState } from "react";
import { Text, View } from "react-native";
import { authHeaders, avatarUrl } from "@/lib/api";

const COLORS = ["#e11d48cc", "#f59e0bcc", "#10b981cc", "#0ea5e9cc", "#8b5cf6cc", "#ec4899cc", "#14b8a6cc", "#f97316cc"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Ảnh đại diện (qua /api/avatars, server kiểm tra chung nhóm); chưa có ảnh hoặc lỗi thì hiện chữ cái đầu. */
export function Avatar({ name, id, avatar, size = 36 }: { name: string; id?: string; avatar?: string | null; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = !!(id && avatar && failed !== avatar);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
        backgroundColor: COLORS[hash(id ?? name) % COLORS.length],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {showImage ? (
        <Image
          source={{ uri: avatarUrl(id!, avatar!), headers: authHeaders(), cacheKey: `avatar-${id}-${avatar}` }}
          style={{ width: size, height: size }}
          cachePolicy="disk"
          transition={120}
          onError={() => setFailed(avatar!)}
        />
      ) : (
        <Text style={{ color: "white", fontWeight: "700", fontSize: size * 0.4 }}>{name.trim().charAt(0).toUpperCase() || "?"}</Text>
      )}
    </View>
  );
}
