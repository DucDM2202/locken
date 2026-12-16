import { showAlert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { openCheckin } from "@/components/feed-card";
import { Photo } from "@/components/photo";
import { Button, Center, styles } from "@/components/ui";
import { api, errorMessage, type MessageItem, type Thread } from "@/lib/api";
import { relativeTime } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/lib/theme";
import { useGroupEvents } from "@/lib/use-group-events";

const MAX_MESSAGE = 500;

/** Trò chuyện riêng với một người. Mở kèm ?checkinId= khi "Reply privately" một ảnh. */
export default function ChatScreen() {
  const { userId, checkinId } = useLocalSearchParams<{ userId: string; checkinId?: string }>();
  const { group, refresh } = useSession();
  const [thread, setThread] = useState<Thread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(checkinId ?? null);
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<MessageItem>>(null);

  const load = useCallback(async () => {
    try {
      setThread(await api<Thread>(`/api/messages/${userId}`));
      setError(null);
      await api(`/api/messages/${userId}/read`, { method: "POST", json: {} }).catch(() => {});
      void refresh(); // số chưa đọc
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [userId, refresh]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useGroupEvents(group?.id, {
    onMessage: (e) => {
      if (e.fromUserId !== userId) return;
      void Haptics.selectionAsync();
      void load();
    },
    onReconnect: load,
  });

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const msg = await api<MessageItem>(`/api/messages/${userId}`, { method: "POST", json: { body, checkinId: replyTo } });
      setThread((t) => (t ? { ...t, messages: [...t.messages, msg] } : t));
      setText("");
      setReplyTo(null);
    } catch (e) {
      showAlert("Couldn't send", errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  const other = thread?.user;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        {other ? <Avatar name={other.name} id={other.id} avatar={other.avatar} size={32} /> : null}
        <Text numberOfLines={1} style={[styles.h2, { flex: 1 }]}>
          {other?.name ?? ""}
        </Text>
      </View>

      {!thread ? (
        <Center>
          {error ? (
            <>
              <Text style={styles.muted}>{error}</Text>
              <Button title="Try again" variant="outline" onPress={() => void load()} />
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </Center>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <FlatList
            ref={list}
            data={thread.messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 12, gap: 8, flexGrow: 1, justifyContent: "flex-end" }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <Text style={[styles.muted, { textAlign: "center" }]}>Only you and {thread.user.name} can see these messages.</Text>
            }
            renderItem={({ item: m }) => (
              <View style={{ alignItems: m.fromMe ? "flex-end" : "flex-start", gap: 4 }}>
                {m.checkinId ? (
                  <Pressable onPress={() => openCheckin(m.checkinId!)}>
                    <Photo id={m.checkinId} size="thumb" style={s.refThumb} />
                  </Pressable>
                ) : null}
                <View style={[s.bubble, m.fromMe ? s.mine : s.theirs]}>
                  <Text style={{ color: m.fromMe ? colors.primaryText : colors.text, fontSize: 15 }}>{m.body}</Text>
                </View>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{relativeTime(m.createdAt)}</Text>
              </View>
            )}
          />

          {thread.canReply ? (
            <View style={{ borderTopWidth: 1, borderTopColor: "#ffffff10" }}>
              {replyTo && (
                <View style={s.replyRow}>
                  <Photo id={replyTo} size="thumb" style={{ width: 40, height: 40, borderRadius: 8 }} />
                  <Text style={[styles.muted, { flex: 1 }]}>Replying to their photo</Text>
                  <Pressable onPress={() => setReplyTo(null)} hitSlop={10}>
                    <Ionicons name="close" size={20} color={colors.muted} />
                  </Pressable>
                </View>
              )}
              <View style={s.inputBar}>
                <TextInput
                  value={text}
                  onChangeText={(t) => setText(t.slice(0, MAX_MESSAGE))}
                  placeholder={`Message ${thread.user.name}…`}
                  placeholderTextColor={colors.muted}
                  style={s.input}
                  multiline
                  maxLength={MAX_MESSAGE}
                  autoFocus={!!checkinId}
                />
                <Pressable onPress={send} disabled={!text.trim() || sending} style={[s.send, (!text.trim() || sending) && { opacity: 0.4 }]}>
                  {sending ? <ActivityIndicator color={colors.primaryText} /> : <Ionicons name="arrow-up" size={20} color={colors.primaryText} />}
                </Pressable>
              </View>
            </View>
          ) : (
            <Text style={[styles.muted, { textAlign: "center", padding: 14 }]}>You&apos;re no longer in a group together.</Text>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: { height: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10 },
  bubble: { maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18 },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.secondary, borderBottomLeftRadius: 6 },
  refThumb: { width: 120, height: 120, borderRadius: radius.md },
  replyRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 10 },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10 },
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
