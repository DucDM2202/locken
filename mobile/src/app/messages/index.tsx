import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { openChat } from "@/components/feed-card";
import { Center, styles } from "@/components/ui";
import { api, type ThreadSummary } from "@/lib/api";
import { relativeTime } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useGroupEvents } from "@/lib/use-group-events";

/** Hộp thư trả lời riêng: mỗi người một dòng, mới nhất trước. */
export default function MessagesScreen() {
  const { group, refresh } = useSession();
  const [threads, setThreads] = useState<ThreadSummary[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ threads: ThreadSummary[] }>("/api/messages");
      setThreads(data.threads);
    } catch {
      setThreads((t) => t ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      void refresh(); // cập nhật số chưa đọc ở Feed
    }, [load, refresh]),
  );
  useGroupEvents(group?.id, { onMessage: load, onReconnect: load });

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={{ padding: 4 }}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={styles.h2}>Messages</Text>
        <View style={{ width: 34 }} />
      </View>
      {threads === null ? (
        <Center>
          <ActivityIndicator color={colors.primary} />
        </Center>
      ) : (
        <FlatList
          data={threads}
          keyExtractor={(t) => t.user.id}
          contentContainerStyle={{ padding: 12, gap: 4, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              colors={[colors.primary]}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
            />
          }
          ListEmptyComponent={
            <Center>
              <Text style={{ fontSize: 40 }}>💬</Text>
              <Text style={styles.h2}>No messages yet</Text>
              <Text style={[styles.muted, { textAlign: "center" }]}>
                Tap “Reply privately” on a friend&apos;s photo, or a name in Calendar, to start a chat.
              </Text>
            </Center>
          }
          renderItem={({ item: t }) => (
            <Pressable onPress={() => openChat(t.user.id)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
              <Avatar name={t.user.name} id={t.user.id} avatar={t.user.avatar} size={46} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: t.unread ? "800" : "600", flex: 1 }}>
                    {t.user.name}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{relativeTime(t.last.createdAt)}</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text numberOfLines={1} style={{ color: t.unread ? colors.text : colors.muted, flex: 1 }}>
                    {t.last.fromMe ? "You: " : ""}
                    {t.last.checkinId ? "📷 " : ""}
                    {t.last.body}
                  </Text>
                  {t.unread > 0 && (
                    <View style={s.badge}>
                      <Text style={{ color: colors.primaryText, fontSize: 11, fontWeight: "800" }}>{t.unread}</Text>
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: { height: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 4 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
});
