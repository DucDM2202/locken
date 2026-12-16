import { Ionicons } from "@expo/vector-icons";
import { useEvent, useEventListener } from "expo";
import { useIsFocused } from "expo-router";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { authHeaders, videoUrl } from "@/lib/api";
import { Photo } from "./photo";

// Chỉ một video phát tại một thời điểm (feed có nhiều video)
let activePlayer: VideoPlayer | null = null;

/** Dừng và tua về đầu (để ngoài component: player là đối tượng native, gán thuộc tính là chủ ý) */
function rewind(player: VideoPlayer) {
  player.pause();
  player.currentTime = 0;
}

/**
 * Video check-in: hiện ảnh bìa + nút ▶, chạm để phát (có tiếng), chạm lần nữa để dừng.
 * Chỉ tải video khi bấm lần đầu; phát xong quay về ảnh bìa. Rời màn hình thì tự dừng.
 */
export function CheckinVideo({ id, seconds, style, children }: { id: string; seconds: number; style?: ViewStyle; children?: React.ReactNode }) {
  const player = useVideoPlayer(null);
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  const [started, setStarted] = useState(false);
  const loaded = useRef(false);
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);

  useEffect(
    () => () => {
      if (activePlayer === player) activePlayer = null;
    },
    [player],
  );

  // Hết video: tua về đầu, hiện lại ảnh bìa
  useEventListener(player, "playToEnd", () => {
    rewind(player);
    setStarted(false);
  });

  function toggle() {
    if (isPlaying) {
      player.pause();
      return;
    }
    if (activePlayer && activePlayer !== player) activePlayer.pause();
    activePlayer = player;
    if (!loaded.current) {
      player.replace({ uri: videoUrl(id), headers: authHeaders() });
      loaded.current = true;
    }
    setStarted(true);
    player.play();
  }

  const showVideo = started && status === "readyToPlay";
  return (
    <Pressable onPress={toggle} style={[{ overflow: "hidden" }, style]}>
      <Photo id={id} style={StyleSheet.absoluteFill} />
      {started && (
        <VideoView
          player={player}
          style={[StyleSheet.absoluteFill, { opacity: showVideo ? 1 : 0 }]}
          contentFit="cover"
          nativeControls={false}
          pointerEvents="none"
        />
      )}
      {children}
      {!isPlaying && (
        <View style={s.badge} pointerEvents="none">
          <Ionicons name="play" size={14} color="white" />
          <Text style={s.badgeText}>{started ? "Paused" : `${seconds}s`}</Text>
        </View>
      )}
      {started && status === "loading" && (
        <View style={s.badge} pointerEvents="none">
          <Text style={s.badgeText}>Loading…</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Xem lại video vừa quay (file trên máy) ở màn chụp: lặp lại, có tiếng. */
export function LocalVideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) player.play();
    else player.pause();
  }, [focused, player]);
  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} pointerEvents="none" />;
}

/** Dấu ▶ nhỏ trên ô lịch có video */
export function VideoMark() {
  return (
    <View style={s.mark} pointerEvents="none">
      <Ionicons name="play" size={9} color="white" />
    </View>
  );
}

const s = StyleSheet.create({
  badge: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#000000a0",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: { color: "white", fontSize: 12, fontWeight: "700" },
  mark: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#000000a0",
    alignItems: "center",
    justifyContent: "center",
  },
});
