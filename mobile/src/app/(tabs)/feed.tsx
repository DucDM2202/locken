import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FeedCard } from "@/components/feed-card";
import { GroupPicker } from "@/components/group-picker";
import { Button, Center, styles } from "@/components/ui";
import { api, errorMessage, type FeedItem, type FeedPage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useGroupEvents } from "@/lib/use-group-events";

export default function FeedScreen() {
  const { me, group } = useSession();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const gid = group?.id;
  const gidRef = useRef(gid);
  useEffect(() => {
    gidRef.current = gid;
  }, [gid]);

  // Đổi nhóm: xoá feed cũ ngay trong lúc render (tránh setState trong effect gây render dây chuyền)
  const [shownGid, setShownGid] = useState(gid);
  if (shownGid !== gid) {
    setShownGid(gid);
    setLoading(true);
    setItems([]);
  }

  const loadFirst = useCallback(async () => {
    if (!gid) return;
    try {
      const page = await api<FeedPage>(`/api/groups/${gid}/feed`);
      if (gidRef.current !== gid) return;
      setItems(page.items);
      setCursor(page.nextCursor);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [gid]);

  // Tải phần đầu khi mở tab, khi đổi nhóm (loadFirst đổi theo gid) và khi quay lại tab Feed (vd. sau khi chụp)
  useFocusEffect(
    useCallback(() => {
      void loadFirst();
    }, [loadFirst]),
  );

  const upsert = useCallback((item: FeedItem) => {
    setItems((prev) => {
      const i = prev.findIndex((x) => x.id === item.id);
      if (i >= 0) return prev.map((x) => (x.id === item.id ? item : x));
      return [item, ...prev].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    });
  }, []);

  useGroupEvents(gid, {
    onCheckin: async ({ checkinId }) => {
      const item = await api<FeedItem>(`/api/checkins/${checkinId}`).catch(() => null);
      if (item) upsert(item);
    },
    onReaction: async ({ checkinId }) => {
      const item = await api<FeedItem>(`/api/checkins/${checkinId}`).catch(() => null);
      if (item) setItems((prev) => prev.map((x) => (x.id === item.id ? item : x)));
    },
    onReconnect: loadFirst,
  });

  async function loadMore() {
    if (!gid || !cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await api<FeedPage>(`/api/groups/${gid}/feed?cursor=${encodeURIComponent(cursor)}`);
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...page.items.filter((x) => !seen.has(x.id))];
      });
      setCursor(page.nextCursor);
    } catch {
      // thử lại khi cuộn tiếp
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <View style={{ height: 52, justifyContent: "center", paddingHorizontal: 16 }}>
        <GroupPicker />
      </View>
      {loading ? (
        <Center>
          <ActivityIndicator color={colors.primary} />
        </Center>
      ) : error && items.length === 0 ? (
        <Center>
          <Text style={styles.muted}>{error}</Text>
          <Button title="Try again" variant="outline" onPress={() => void loadFirst()} />
        </Center>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(x) => x.id}
          contentContainerStyle={{ padding: 12, gap: 28, flexGrow: 1 }}
          renderItem={({ item }) => (
            <FeedCard
              item={item}
              isMine={item.userId === me?.user.id}
              onChange={upsert}
              onDeleted={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
            />
          )}
          onEndReached={loadMore}
          onEndReachedThreshold={1.5}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              colors={[colors.primary]}
              onRefresh={() => {
                setRefreshing(true);
                void loadFirst();
              }}
            />
          }
          ListEmptyComponent={
            <Center>
              <Text style={{ fontSize: 44 }}>🌱</Text>
              <Text style={styles.h2}>No photos in this group yet</Text>
              <Text style={styles.muted}>Be the first to check in!</Text>
              <Button title="Take a check-in" onPress={() => router.navigate("/camera")} />
            </Center>
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.muted} /> : undefined}
        />
      )}
    </SafeAreaView>
  );
}
