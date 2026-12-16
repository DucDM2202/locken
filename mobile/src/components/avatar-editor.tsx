import { showAlert } from "@/lib/alert";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { api, errorMessage } from "@/lib/api";
import { appendFile } from "@/lib/upload";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Button } from "./ui";

/**
 * Đổi ảnh đại diện. Ngoại lệ duy nhất được chọn ảnh từ thư viện (check-in thì không):
 * bộ chọn ảnh của hệ thống, không xin quyền đọc cả thư viện.
 */
export function AvatarEditor() {
  const { me, refresh } = useSession();
  const [busy, setBusy] = useState(false);
  if (!me) return null;

  async function upload(uri: string) {
    setBusy(true);
    try {
      // Thu về rộng 512px cho nhẹ, giữ tỉ lệ (web không có bước cắt vuông; server tự cắt 256x256 ở giữa)
      const ctx = ImageManipulator.manipulate(uri);
      ctx.resize({ width: 512 });
      const img = await ctx.renderAsync();
      const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      const form = new FormData();
      await appendFile(form, "photo", out.uri, "avatar.jpg");
      await api("/api/me/avatar", { method: "POST", body: form });
      await refresh();
    } catch (e) {
      showAlert("Couldn't update your picture", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function pick(source: "library" | "camera") {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return showAlert("Camera access is off", "Allow the camera in Settings to take a picture.");
      res = await ImagePicker.launchCameraAsync({ ...opts, cameraType: ImagePicker.CameraType.front });
    } else {
      res = await ImagePicker.launchImageLibraryAsync(opts);
    }
    if (!res.canceled && res.assets[0]) await upload(res.assets[0].uri);
  }

  function remove() {
    showAlert("Remove your profile picture?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await api("/api/me/avatar", { method: "DELETE" });
            await refresh();
          } catch (e) {
            showAlert("Couldn't remove", errorMessage(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <View style={{ alignItems: "center", gap: 12 }}>
      <View>
        <Avatar name={me.user.name} id={me.user.id} avatar={me.user.avatar} size={96} />
        {busy && (
          <View style={{ position: "absolute", inset: 0, borderRadius: 48, backgroundColor: "#0008", alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={colors.primary} />
          </View>
        )}
      </View>
      <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
        <Button title="Choose photo" variant="secondary" onPress={() => void pick("library")} disabled={busy} style={{ flex: 1 }} />
        <Button title="Take photo" variant="secondary" onPress={() => void pick("camera")} disabled={busy} style={{ flex: 1 }} />
      </View>
      {me.user.avatar && !busy ? (
        <Text onPress={remove} style={{ color: colors.muted, fontSize: 13 }}>
          Remove picture
        </Text>
      ) : null}
    </View>
  );
}
