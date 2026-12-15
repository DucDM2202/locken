import { Image } from "expo-image";
import { useState } from "react";
import { Text, View, type ViewStyle } from "react-native";
import { authHeaders, photoUrl } from "@/lib/api";
import { colors } from "@/lib/theme";

/** Ảnh check-in: tải qua /api/photos (server kiểm tra quyền), gửi kèm token. */
export function Photo({ id, size = "full", style }: { id: string; size?: "full" | "thumb"; style?: ViewStyle }) {
  const [error, setError] = useState(false);
  return (
    <View style={[{ backgroundColor: "#1c1c1c", overflow: "hidden" }, style]}>
      {error ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.muted, fontSize: 12 }}>Couldn&apos;t load photo</Text>
        </View>
      ) : (
        <Image
          source={{ uri: photoUrl(id, size), headers: authHeaders(), cacheKey: `${id}-${size}` }}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={150}
          cachePolicy="disk"
          onError={() => setError(true)}
        />
      )}
    </View>
  );
}
