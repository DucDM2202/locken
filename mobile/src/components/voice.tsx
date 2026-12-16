import { showAlert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  type AudioPlayer,
  type RecordingOptions,
} from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/lib/theme";

export const MAX_VOICE_SECONDS = 60;

/** AAC mono 64 kbps trong .m4a: 60 giây ≈ 0,5 MB */
const VOICE_PRESET: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  // Web (Safari iPhone): ghi AAC trong mp4 để server nhận (kiểm tra chữ ký ftyp), không dùng webm mặc định
  web: { mimeType: "audio/mp4", bitsPerSecond: 64000 },
};

export type VoiceClip = { uri: string; seconds: number };

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Chỉ một voice note phát tại một thời điểm
let activePlayer: AudioPlayer | null = null;

/** Nút phát voice note. Chỉ tải file khi bấm play lần đầu (feed nhiều voice không tải hết một lúc). */
export function VoicePlayer({ uri, headers, seconds }: { uri: string; headers?: Record<string, string>; seconds: number }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loaded = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (activePlayer === player) activePlayer = null;
    },
    [player],
  );

  // Phát hết thì tua về đầu để bấm nghe lại
  useEffect(() => {
    if (status.didJustFinish) {
      void player.seekTo(0);
      player.pause();
    }
  }, [status.didJustFinish, player]);

  async function toggle() {
    if (status.playing) {
      player.pause();
      return;
    }
    if (activePlayer && activePlayer !== player) activePlayer.pause();
    activePlayer = player;
    if (loaded.current !== uri) {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
      player.replace({ uri, headers });
      loaded.current = uri;
    }
    player.play();
  }

  const shown = status.playing || status.currentTime > 0 ? status.currentTime : seconds;
  return (
    <Pressable onPress={toggle} style={({ pressed }) => [s.pill, pressed && { opacity: 0.8 }]} hitSlop={6}>
      <Ionicons name={status.playing ? "pause" : "play"} size={16} color={colors.primaryText} />
      <Text style={s.pillText}>🎙 {fmt(shown)}</Text>
      {status.isBuffering && !status.playing ? <Text style={[s.pillText, { opacity: 0.6 }]}>…</Text> : null}
    </Pressable>
  );
}

/** Ghi voice note (tuỳ chọn) khi check-in: bấm để ghi, bấm để dừng, tối đa 60 giây. */
export function VoiceRecorder({ value, onChange, disabled }: { value: VoiceClip | null; onChange: (v: VoiceClip | null) => void; disabled?: boolean }) {
  const recorder = useAudioRecorder(VOICE_PRESET);
  const state = useAudioRecorderState(recorder, 250);
  const [starting, setStarting] = useState(false);
  const elapsed = Math.floor(state.durationMillis / 1000);

  async function start() {
    if (starting || disabled) return;
    setStarting(true);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        showAlert(
          "Microphone access is off",
          "Allow the microphone in Settings to record a voice note.",
          perm.canAskAgain ? undefined : [{ text: "Cancel", style: "cancel" }, { text: "Open Settings", onPress: () => Linking.openSettings() }],
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      showAlert("Couldn't start recording", String((e as Error)?.message ?? e));
    } finally {
      setStarting(false);
    }
  }

  const stopping = useRef(false);
  async function stop() {
    if (stopping.current) return;
    stopping.current = true;
    try {
      const ms = recorder.getStatus().durationMillis;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      const uri = recorder.uri;
      if (uri) onChange({ uri, seconds: Math.min(MAX_VOICE_SECONDS, Math.max(1, Math.round(ms / 1000))) });
    } finally {
      stopping.current = false;
    }
  }

  // Tự dừng ở 60 giây
  useEffect(() => {
    if (state.isRecording && state.durationMillis >= MAX_VOICE_SECONDS * 1000) void stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isRecording, state.durationMillis]);

  if (state.isRecording) {
    return (
      <Pressable onPress={stop} style={[s.row, { borderColor: colors.danger }]}>
        <View style={s.dot} />
        <Text style={{ color: colors.text, flex: 1, fontWeight: "600" }}>
          Recording {fmt(elapsed)} / {fmt(MAX_VOICE_SECONDS)}
        </Text>
        <Ionicons name="stop-circle" size={26} color={colors.danger} />
      </Pressable>
    );
  }

  if (value) {
    return (
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <VoicePlayer uri={value.uri} seconds={value.seconds} />
        <Pressable onPress={() => onChange(null)} hitSlop={10} disabled={disabled} style={{ padding: 4 }}>
          <Ionicons name="trash-outline" size={20} color={colors.muted} />
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable onPress={start} disabled={disabled || starting} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
      <Ionicons name="mic-outline" size={20} color={colors.text} />
      <Text style={{ color: colors.text, flex: 1 }}>Add a voice note</Text>
      <Text style={{ color: colors.muted, fontSize: 12 }}>optional · up to 1 min</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillText: { color: colors.primaryText, fontWeight: "700", fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
});
