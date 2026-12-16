import { showAlert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api, authHeaders, errorMessage, voiceUrl, type FeedItem, type ReactionSummary } from "@/lib/api";
import { relativeTime } from "@/lib/dates";
import { REACTION_EMOJIS, SKILL_LABELS } from "@/lib/skills";
import { colors, radius } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Photo } from "./photo";
import { CheckinVideo } from "./video";
import { VoicePlayer } from "./voice";

export function SkillBadge({ skill, minutes }: { skill: FeedItem["skill"]; minutes: number | null }) {
  const s = SKILL_LABELS[skill];
  return (
    <View style={s_.badge}>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
        {s.emoji} {s.label}
        {minutes ? <Text style={{ color: colors.muted }}> · {minutes >= 60 ? "60+" : minutes} min</Text> : null}
      </Text>
    </View>
  );
}

export const openCheckin = (id: string) => router.push({ pathname: "/checkin/[id]", params: { id } });
export const openChat = (userId: string, checkinId?: string) =>
  router.push({ pathname: "/messages/[userId]", params: checkinId ? { userId, checkinId } : { userId } });

export function FeedCard({
  item,
  isMine,
  onChange,
  onDeleted,
  detail = false,
}: {
  item: FeedItem;
  isMine: boolean;
  onChange: (next: FeedItem) => void;
  onDeleted: () => void;
  /** Đang ở màn chi tiết: không mở lồng màn chi tiết nữa */
  detail?: boolean;
}) {
  async function toggle(emoji: string) {
    void Haptics.selectionAsync();
    const before = item.reactions;
    const has = before.find((r) => r.emoji === emoji);
    let optimistic: ReactionSummary[];
    if (has?.mine) {
      optimistic = before
        .map((r) => (r.emoji === emoji ? { ...r, count: r.count - 1, mine: false } : r))
        .filter((r) => r.count > 0);
    } else if (has) {
      optimistic = before.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r));
    } else {
      optimistic = [...before, { emoji, count: 1, mine: true }];
    }
    onChange({ ...item, reactions: optimistic });
    try {
      const data = await api<{ reactions: ReactionSummary[] }>(`/api/checkins/${item.id}/reactions`, {
        method: "POST",
        json: { emoji },
      });
      onChange({ ...item, reactions: data.reactions });
    } catch (e) {
      onChange({ ...item, reactions: before });
      showAlert("Couldn't send reaction", errorMessage(e));
    }
  }

  function askDelete() {
    showAlert("Delete this check-in?", "The photo will be removed from every group.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/checkins?id=${item.id}`, { method: "DELETE" });
            onDeleted();
          } catch (e) {
            showAlert("Couldn't delete", errorMessage(e));
          }
        },
      },
    ]);
  }

  return (
    <View style={{ gap: 8 }}>
      <View style={s_.header}>
        <Avatar name={item.userName} id={item.userId} avatar={item.userAvatar} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
            {item.userName}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{relativeTime(item.createdAt)}</Text>
        </View>
        <SkillBadge skill={item.skill} minutes={item.minutes} />
        {isMine && (
          <Pressable onPress={askDelete} hitSlop={10} style={{ padding: 4 }}>
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {item.videoSeconds ? (
        // Video: chạm để phát/dừng (vào màn chi tiết bằng nút bình luận)
        <CheckinVideo id={item.id} seconds={item.videoSeconds} style={{ width: "100%", aspectRatio: 1, borderRadius: radius.xl }}>
          {item.caption ? (
            <View style={s_.captionWrap} pointerEvents="none">
              <Text style={s_.caption}>{item.caption}</Text>
            </View>
          ) : null}
        </CheckinVideo>
      ) : (
        <Pressable disabled={detail} onPress={() => openCheckin(item.id)}>
          <Photo id={item.id} style={{ width: "100%", aspectRatio: 1, borderRadius: radius.xl }} />
          {item.caption ? (
            <View style={s_.captionWrap} pointerEvents="none">
              <Text style={s_.caption}>{item.caption}</Text>
            </View>
          ) : null}
        </Pressable>
      )}

      {item.voiceSeconds ? (
        <View style={{ paddingHorizontal: 2 }}>
          <VoicePlayer uri={voiceUrl(item.id)} headers={authHeaders()} seconds={item.voiceSeconds} />
        </View>
      ) : null}

      <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 2 }}>
        {REACTION_EMOJIS.map((e) => {
          const r = item.reactions.find((x) => x.emoji === e);
          return (
            <Pressable
              key={e}
              onPress={() => toggle(e)}
              style={({ pressed }) => [
                s_.reaction,
                r?.mine && { backgroundColor: "#f5c51826", borderColor: "#f5c51899" },
                pressed && { transform: [{ scale: 0.9 }] },
              ]}
            >
              <Text style={{ fontSize: 17 }}>{e}</Text>
              {r && r.count > 0 ? <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{r.count}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      {!detail && (
        <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 2 }}>
          <Pressable onPress={() => openCheckin(item.id)} style={({ pressed }) => [s_.action, pressed && { opacity: 0.7 }]}>
            <Ionicons name="chatbubble-outline" size={16} color={colors.text} />
            <Text style={s_.actionText}>{item.commentCount > 0 ? `${item.commentCount}` : "Comment"}</Text>
          </Pressable>
          {!isMine && (
            <Pressable onPress={() => openChat(item.userId, item.id)} style={({ pressed }) => [s_.action, pressed && { opacity: 0.7 }]}>
              <Ionicons name="paper-plane-outline" size={16} color={colors.text} />
              <Text style={s_.actionText}>Reply privately</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const s_ = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 2 },
  badge: { backgroundColor: colors.secondary, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  captionWrap: { position: "absolute", left: 0, right: 0, bottom: 14, alignItems: "center" },
  caption: {
    color: "white",
    backgroundColor: "#000000a0",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    overflow: "hidden",
    fontSize: 14,
    maxWidth: "85%",
    textAlign: "center",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#26262699",
  },
  actionText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  reaction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 38,
    minWidth: 46,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "transparent",
    backgroundColor: "#26262699",
  },
});
