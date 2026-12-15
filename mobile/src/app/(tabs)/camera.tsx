import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { router, useIsFocused } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Center, Chip, styles } from "@/components/ui";
import { api, errorMessage, newId } from "@/lib/api";
import { useSession } from "@/lib/session";
import { MINUTE_OPTIONS, SKILL_LABELS, SKILLS, type Skill } from "@/lib/skills";
import { colors } from "@/lib/theme";

type Shot = { uri: string; id: string };

export default function CameraScreen() {
  const { me, refresh } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const cameraRef = useRef<CameraView>(null);

  const [facing, setFacing] = useState<CameraType>("back");
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const [caption, setCaption] = useState("");
  const [skill, setSkill] = useState<Skill | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setAppActive(s === "active"));
    (async () => {
      const f = await SecureStore.getItemAsync("facing");
      if (f === "front" || f === "back") setFacing(f);
      const s = (await SecureStore.getItemAsync("lastSkill")) as Skill | null;
      if (s && SKILLS.includes(s)) setSkill(s);
    })();
    return () => sub.remove();
  }, []);

  function flip() {
    const next = facing === "back" ? "front" : "back";
    setReady(false);
    setFacing(next);
    void SecureStore.setItemAsync("facing", next);
  }

  async function capture() {
    if (!cameraRef.current || !ready || capturing) return;
    setCapturing(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      // Cắt vuông ở giữa (khớp khung xem trước) và thu về 1080x1080
      const s = Math.min(pic.width, pic.height);
      const ctx = ImageManipulator.manipulate(pic.uri);
      ctx.crop({ originX: (pic.width - s) / 2, originY: (pic.height - s) / 2, width: s, height: s });
      ctx.resize({ width: 1080, height: 1080 });
      const img = await ctx.renderAsync();
      const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      setShot({ uri: out.uri, id: newId() });
    } catch (e) {
      Alert.alert("Couldn't take photo", String((e as Error)?.message ?? e));
    } finally {
      setCapturing(false);
    }
  }

  function retake() {
    setShot(null);
    setReady(false);
  }

  async function send() {
    if (!shot || !skill || sending) return;
    setSending(true);
    const form = new FormData();
    form.append("id", shot.id); // giữ id khi gửi lại để không bị trùng
    form.append("photo", new File(shot.uri) as unknown as Blob);
    form.append("skill", skill);
    if (caption.trim()) form.append("caption", caption.trim());
    if (minutes) form.append("minutes", String(minutes));
    try {
      await api("/api/checkins", { method: "POST", body: form });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void SecureStore.setItemAsync("lastSkill", skill);
      setShot(null);
      setCaption("");
      setMinutes(null);
      setSending(false);
      void refresh();
      router.navigate("/feed");
    } catch (e) {
      setSending(false);
      Alert.alert("Not sent yet", `${errorMessage(e)}\n\nYour photo is still here. Tap Send to try again.`);
    }
  }

  // ----- Quyền camera -----
  if (!permission) return <View style={{ flex: 1 }} />;
  if (!permission.granted) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Center>
          <Text style={{ fontSize: 44 }}>📷</Text>
          <Text style={styles.h2}>Allow camera access</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>
            Streakly only takes live photos as daily proof of study. It never reads your photo library.
          </Text>
          {permission.canAskAgain ? (
            <Button title="Allow camera" onPress={requestPermission} style={{ alignSelf: "stretch" }} />
          ) : (
            <>
              <Text style={[styles.muted, { textAlign: "center" }]}>
                Camera access is turned off. Go to Settings → Permissions → Camera → Allow.
              </Text>
              <Button title="Open Settings" onPress={() => Linking.openSettings()} style={{ alignSelf: "stretch" }} />
            </>
          )}
        </Center>
      </SafeAreaView>
    );
  }

  const streakChip = (
    <View style={[s.chip, me?.checkedToday && { backgroundColor: "#f5c51826" }]}>
      <Text style={{ color: me?.checkedToday ? colors.primary : colors.muted, fontWeight: "700" }}>
        🔥 {me?.streak ?? 0}
        {me?.checkedToday ? "  ✓ today" : ""}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" scrollEnabled={!!shot}>
          <View style={s.header}>
            <Text style={styles.h2}>Streakly</Text>
            {streakChip}
          </View>

          <View style={s.frame}>
            {shot ? (
              <>
                <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={s.captionWrap}>
                  <TextInput
                    value={caption}
                    onChangeText={(t) => setCaption(t.slice(0, 40))}
                    maxLength={40}
                    placeholder="Add a caption…"
                    placeholderTextColor="#ffffffa0"
                    returnKeyType="done"
                    style={s.captionInput}
                  />
                </View>
              </>
            ) : focused && appActive ? (
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
                mirror={facing === "front"}
                onCameraReady={() => setReady(true)}
                onMountError={(e) => Alert.alert("Couldn't open the camera", e.message)}
              />
            ) : null}
            {!shot && !ready && (
              <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]} pointerEvents="none">
                <ActivityIndicator color={colors.muted} />
              </View>
            )}
          </View>

          {!shot ? (
            <View style={s.controls}>
              <View style={{ width: 48 }} />
              <Pressable onPress={capture} disabled={!ready || capturing} style={({ pressed }) => [s.shutter, pressed && { transform: [{ scale: 0.92 }] }, (!ready || capturing) && { opacity: 0.4 }]}>
                <View style={s.shutterInner} />
              </Pressable>
              <Pressable onPress={flip} style={s.flip} hitSlop={8}>
                <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 14, marginTop: 16 }}>
              <Text style={s.label}>What did you study today?</Text>
              <View style={s.grid}>
                {SKILLS.map((k) => (
                  <Chip key={k} label={`${SKILL_LABELS[k].emoji} ${SKILL_LABELS[k].label}`} active={skill === k} onPress={() => setSkill(k)} style={{ width: "31.5%" }} />
                ))}
              </View>
              <Text style={s.label}>How many minutes? (optional)</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {MINUTE_OPTIONS.map((m) => (
                  <Chip key={m} label={m === 60 ? "60+" : String(m)} active={minutes === m} onPress={() => setMinutes(minutes === m ? null : m)} style={{ flex: 1, borderRadius: 999 }} />
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <Button title="Retake" variant="secondary" onPress={retake} disabled={sending} style={{ flex: 1 }} />
                <Button title={skill ? "Send" : "Pick a skill"} onPress={send} loading={sending} disabled={!skill} style={{ flex: 2 }} />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 },
  chip: { backgroundColor: colors.secondary, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  frame: { width: "100%", aspectRatio: 1, borderRadius: 32, overflow: "hidden", backgroundColor: "#161616" },
  captionWrap: { position: "absolute", left: 0, right: 0, bottom: 16, alignItems: "center" },
  captionInput: {
    width: "85%",
    backgroundColor: "#00000090",
    color: "white",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    textAlign: "center",
  },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 32, paddingVertical: 28 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 66, height: 66, borderRadius: 33, backgroundColor: "white" },
  flip: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  label: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between" },
});

