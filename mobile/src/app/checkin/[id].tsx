import { showAlert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { FeedCard, openChat } from "@/components/feed-card";
import { Button, Center, styles } from "@/components/ui";
import { api, errorMessage, type CommentItem, type FeedItem } from "@/lib/api";
import { relativeTime } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useGroupEvents } from "@/lib/use-group-events";

const MAX_COMMENT = 200;

/** Một check-in: ảnh, voice note (nghe lại được), reaction, bình luận, trả lời riêng. */
export default function CheckinScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, group } = useSession();
  const [item, setItem] = useState<FeedItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const loadItem = useCallback(async () => {
    try {
      setItem(await api<FeedItem>(`/api/checkins/${id}`));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  const loadComments = useCallback(async () => {
    try {
      const data = await api<{ comments: CommentItem[] }>(`/api/checkins/${id}/comments`);
      setComments(data.comments);
    } catch {
      // giữ danh sách cũ
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void loadItem();
      void loadComments();
    }, [loadItem, loadComments]),
  );

  useGroupEvents(group?.id, {
    onComment: (e) => {
      if (e.checkinId === id) void loadComments();
    },
    onReaction: (e) => {
      if (e.checkinId === id) void loadItem();
    },
    onReconnect: () => {
      void loadItem();
      void loadComments();
    },
  });

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const data = await api<{ comments: CommentItem[] }>(`/api/checkins/${id}/comments`, { method: "POST", json: { body } });
      setComments(data.comments);
      setText("");
      setItem((it) => (it ? { ...it, commentCount: data.comments.length } : it));
    } catch (e) {
      showAlert("Couldn't post comment", errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  function askDelete(c: CommentItem) {
    showAlert("Delete this comment?", undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/comments/${c.id}`, { method: "DELETE" });
            setComments((list) => list.filter((x) => x.id !== c.id));
          } catch (e) {
            showAlert("Couldn't delete", errorMessage(e));
          }
        },
      },
    ]);
  }

  const header = (
    <View style={s.header}>
      <Pressable onPress={() => router.back()} hitSlop={10} style={{ padding: 4 }}>
        <Ionicons name="chevron-back" size={26} color={colors.text} />
      </Pressable>
      <Text style={styles.h2}>Check-in</Text>
      <View style={{ width: 34 }} />
    </View>
  );

  if (!item) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        {header}
        <Center>
          {error ? (
            <>
              <Text style={styles.muted}>{error}</Text>
              <Button title="Try again" variant="outline" onPress={() => void loadItem()} />
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </Center>
      </SafeAreaView>
    );
  }

  const isMine = item.userId === me?.user.id;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
      {header}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={{ padding: 12, gap: 18 }} keyboardShouldPersistTaps="handled">
          <FeedCard item={item} isMine={isMine} onChange={setItem} onDeleted={() => router.back()} detail />

          {!isMine && (
            <Button title={`Reply privately to ${item.userName}`} variant="outline" onPress={() => openChat(item.userId, item.id)} />
          )}

          <View style={{ gap: 14 }}>
            <Text style={styles.muted}>
              {comments.length === 0 ? "No comments yet" : `${comments.length} comment${comments.length === 1 ? "" : "s"}`}
            </Text>
            {comments.map((c) => (
              <Pressable key={c.id} onLongPress={c.canDelete ? () => askDelete(c) : undefined} style={{ flexDirection: "row", gap: 10 }}>
                <Avatar name={c.userName} id={c.userId} avatar={c.userAvatar} size={32} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: colors.text }}>
                    <Text style={{ fontWeight: "700" }}>{c.userId === me?.user.id ? "Me" : c.userName}</Text>
                    {"  "}
                    <Text style={{ color: colors.muted, fontSize: 12 }}>{relativeTime(c.createdAt)}</Text>
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 15 }}>{c.body}</Text>
                </View>
              </Pressable>
            ))}
            {comments.some((c) => c.canDelete) && <Text style={[styles.muted, { fontSize: 12 }]}>Long-press a comment to delete it.</Text>}
          </View>
        </ScrollView>

        <View style={s.inputBar}>
          <TextInput
            value={text}
            onChangeText={(t) => setText(t.slice(0, MAX_COMMENT))}
            placeholder="Add a comment…"
            placeholderTextColor={colors.muted}
            style={s.input}
            multiline
            maxLength={MAX_COMMENT}
          />
          <Pressable onPress={send} disabled={!text.trim() || sending} style={[s.send, (!text.trim() || sending) && { opacity: 0.4 }]}>
            {sending ? <ActivityIndicator color={colors.primaryText} /> : <Ionicons name="arrow-up" size={20} color={colors.primaryText} />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: "#ffffff10",
    backgroundColor: colors.bg,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    color: colors.text,
    backgroundColor: colors.secondary,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
});
