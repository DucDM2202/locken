import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, useMicrophonePermissions, type CameraMode, type CameraType } from "expo-camera";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { router, useIsFocused } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { createVideoPlayer } from "expo-video";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NudgeBanner } from "@/components/nudge-banner";
import { Button, Center, Chip, styles } from "@/components/ui";
import { LocalVideoPreview } from "@/components/video";
import { VoiceRecorder, type VoiceClip } from "@/components/voice";
import { api, errorMessage, newId } from "@/lib/api";
import { askReminderPermissionOnce } from "@/lib/reminders";
import { useSession } from "@/lib/session";
import { MINUTE_OPTIONS, SKILL_LABELS, SKILLS, type Skill } from "@/lib/skills";
import { colors } from "@/lib/theme";

const MAX_VIDEO_SECONDS = 5;

/** Ảnh vừa chụp; nếu quay video thì `uri` là ảnh bìa (khung hình đầu, cắt vuông) và `video` là file .mp4 */
type Shot = { uri: string; id: string; video?: { uri: string; seconds: number } };

/** Cắt vuông ở giữa và thu về 1080x1080 JPEG (khớp khung xem trước vuông). */
async function squareJpeg(source: Parameters<typeof ImageManipulator.manipulate>[0], width: number, height: number) {
  const side = Math.min(width, height);
  const ctx = ImageManipulator.manipulate(source);
  ctx.crop({ originX: (width - side) / 2, originY: (height - side) / 2, width: side, height: side });
  ctx.resize({ width: 1080, height: 1080 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return out.uri;
}

/** Ảnh bìa cho video: lấy khung hình đầu bằng expo-video. */
async function videoPoster(uri: string) {
  const player = createVideoPlayer(uri);
  try {
    const [thumb] = await player.generateThumbnailsAsync(0);
    return await squareJpeg(thumb, thumb.width, thumb.height);
  } finally {
    player.release();
  }
}

export default function CameraScreen() {
  const { me, refresh } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const cameraRef = useRef<CameraView>(null);

  const [facing, setFacing] = useState<CameraType>("back");
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [mode, setMode] = useState<CameraMode>("picture");
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [shot, setShot] = useState<Shot | null>(null);
  const [caption, setCaption] = useState("");
  const [skill, setSkill] = useState<Skill | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [voice, setVoice] = useState<VoiceClip | null>(null);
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
      setShot({ uri: await squareJpeg(pic.uri, pic.width, pic.height), id: newId() });
    } catch (e) {
      Alert.alert("Couldn't take photo", String((e as Error)?.message ?? e));
    } finally {
      setCapturing(false);
    }
  }

  /** Quay video: bấm để bắt đầu, bấm lần nữa để dừng; tự dừng ở 5 giây. */
  async function toggleRecording() {
    const cam = cameraRef.current;
    if (!cam || !ready || capturing) return;
    if (recording) {
      cam.stopRecording();
      return;
    }
    if (!micPermission?.granted) {
      const res = await requestMicPermission();
      if (!res.granted) {
        Alert.alert(
          "Microphone needed for video",
          "Videos are recorded with sound. Allow the microphone in Settings, or switch back to Photo.",
          res.canAskAgain ? undefined : [{ text: "Cancel", style: "cancel" }, { text: "Open Settings", onPress: () => Linking.openSettings() }],
        );
        return;
      }
    }
    setRecording(true);
    setRecSeconds(0);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const t0 = Date.now();
    try {
      // iOS: ép H.264 (iPhone mới mặc định HEVC, máy Android cũ không phát được; videoBitrate cũng cần codec trên iOS)
      const res = await cam.recordAsync({ maxDuration: MAX_VIDEO_SECONDS, ...(Platform.OS === "ios" ? { codec: "avc1" as const } : {}) });
      if (!res?.uri) throw new Error("No video was saved");
      const seconds = Math.min(MAX_VIDEO_SECONDS, Math.max(1, Math.round((Date.now() - t0) / 1000)));
      setCapturing(true);
      const poster = await videoPoster(res.uri);
      setShot({ uri: poster, id: newId(), video: { uri: res.uri, seconds } });
      setVoice(null);
    } catch (e) {
      Alert.alert("Couldn't record video", String((e as Error)?.message ?? e));
    } finally {
      setRecording(false);
      setCapturing(false);
    }
  }

  function switchMode(next: CameraMode) {
    if (recording || next === mode) return;
    void Haptics.selectionAsync();
    setMode(next);
    if (next === "video" && !micPermission?.granted) void requestMicPermission();
  }

  function retake() {
    setShot(null);
    setVoice(null);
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
    if (shot.video) {
      form.append("video", new File(shot.video.uri) as unknown as Blob);
      form.append("videoSeconds", String(shot.video.seconds));
    } else if (voice) {
      form.append("voice", new File(voice.uri) as unknown as Blob);
      form.append("voiceSeconds", String(voice.seconds));
    }
    try {
      await api("/api/checkins", { method: "POST", body: form });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void SecureStore.setItemAsync("lastSkill", skill);
      setShot(null);
      setCaption("");
      setMinutes(null);
      setVoice(null);
      setSending(false);
      void refresh();
      router.navigate("/feed");
      // Lần đầu check-in xong là lúc hợp lý nhất để xin quyền nhắc học buổi tối
      void askReminderPermissionOnce();
    } catch (e) {
      setSending(false);
      Alert.alert("Not sent yet", `${errorMessage(e)}\n\nYour ${shot.video ? "video" : "photo"} is still here. Tap Send to try again.`);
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
            Streakly only takes live photos and short videos as daily proof of study. It never reads your photo library.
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
          {!shot && (
            <View style={{ marginBottom: 10 }}>
              <NudgeBanner onCamera />
            </View>
          )}

          <View style={s.frame}>
            {shot ? (
              <>
                {shot.video ? (
                  <LocalVideoPreview uri={shot.video.uri} />
                ) : (
                  <Image source={{ uri: shot.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                )}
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
                mode={mode}
                videoQuality="720p"
                videoBitrate={2_500_000}
                onRecordingProgress={(e) => setRecSeconds(e.duration)}
                onCameraReady={() => setReady(true)}
                onMountError={(e) => Alert.alert("Couldn't open the camera", e.message)}
              />
            ) : null}
            {recording && (
              <View style={s.recBadge} pointerEvents="none">
                <View style={s.recDot} />
                <Text style={{ color: "white", fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                  0:0{Math.min(MAX_VIDEO_SECONDS, Math.floor(recSeconds))} / 0:0{MAX_VIDEO_SECONDS}
                </Text>
              </View>
            )}
            {!shot && !ready && (
              <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]} pointerEvents="none">
                <ActivityIndicator color={colors.muted} />
              </View>
            )}
          </View>

          {!shot ? (
            <>
              <View style={s.modes}>
                {(["picture", "video"] as const).map((m) => (
                  <Pressable key={m} onPress={() => switchMode(m)} disabled={recording} hitSlop={6} style={[s.modeBtn, mode === m && s.modeBtnActive]}>
                    <Text style={[s.modeText, mode === m && { color: colors.primaryText }]}>{m === "picture" ? "Photo" : `Video · ${MAX_VIDEO_SECONDS}s`}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={s.controls}>
                <View style={{ width: 48 }} />
                <Pressable
                  onPress={mode === "video" ? toggleRecording : capture}
                  disabled={!ready || capturing}
                  style={({ pressed }) => [s.shutter, pressed && { transform: [{ scale: 0.92 }] }, (!ready || capturing) && { opacity: 0.4 }]}
                >
                  <View style={mode === "video" ? (recording ? s.stopInner : s.recInner) : s.shutterInner} />
                </Pressable>
                <Pressable onPress={flip} disabled={recording} style={[s.flip, recording && { opacity: 0.4 }]} hitSlop={8}>
                  <Ionicons name="camera-reverse-outline" size={24} color={colors.text} />
                </Pressable>
              </View>
            </>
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
              {/* Video đã có tiếng nên không kèm voice note */}
              {!shot.video && (
                <>
                  <Text style={s.label}>Voice note</Text>
                  <VoiceRecorder value={voice} onChange={setVoice} disabled={sending} />
                </>
              )}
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
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 32, paddingTop: 16, paddingBottom: 28 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 4, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  shutterInner: { width: 66, height: 66, borderRadius: 33, backgroundColor: "white" },
  recInner: { width: 66, height: 66, borderRadius: 33, backgroundColor: "#ef4444" },
  stopInner: { width: 30, height: 30, borderRadius: 6, backgroundColor: "#ef4444" },
  modes: { flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 14 },
  modeBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.secondary },
  modeBtnActive: { backgroundColor: colors.primary },
  modeText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  recBadge: {
    position: "absolute",
    top: 14,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#000000a0",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#ef4444" },
  flip: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" },
  label: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between" },
});

