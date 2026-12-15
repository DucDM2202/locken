import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { SkillBadge } from "@/components/feed-card";
import { GroupPicker } from "@/components/group-picker";
import { Photo } from "@/components/photo";
import { Button, Center, styles } from "@/components/ui";
import { api, errorMessage, type CalendarCell, type CalendarData } from "@/lib/api";
import { relativeTime, weekdayLabel } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/lib/theme";
import { useGroupEvents } from "@/lib/use-group-events";

const CELL = 44;
const GAP = 4;
const NAME_COL = 64;

export default function CalendarScreen() {
  const { me, group } = useSession();
  const [data, setData] = useState<CalendarData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<{ name: string; id: string; date: string; list: CalendarCell[] } | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const gid = group?.id;

  const load = useCallback(async () => {
    if (!gid) return;
    try {
      setData(await api<CalendarData>(`/api/groups/${gid}/calendar`));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRefreshing(false);
    }
  }, [gid]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useGroupEvents(gid, { onCheckin: load, onReconnect: load });

  if (!data) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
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
      </SafeAreaView>
    );
  }

  const meId = me?.user.id;
  const missing = data.missing;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <View style={{ height: 52, justifyContent: "center", paddingHorizontal: 16 }}>
        <GroupPicker />
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 12, gap: 14 }}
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
      >
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Stat label="Group streak" value={data.groupStreak} hint="days everyone studied" />
          <Stat label="My streak" value={data.myStreak} hint={data.meDone ? "studied today ✓" : "not yet today"} />
        </View>

        <View style={[s.banner, missing.length === 0 && { backgroundColor: "#16a34a26" }]}>
          <Text style={{ color: missing.length === 0 ? colors.success : colors.text, fontSize: 14 }}>
            {missing.length === 0
              ? "🎉 Everyone has studied today!"
              : `${missing.length} ${missing.length === 1 ? "person hasn't" : "people haven't"} studied yet today${
                  missing.length <= 4 ? `: ${missing.map((m) => (m.id === meId ? "you" : m.name)).join(", ")}` : ""
                }`}
          </Text>
        </View>

        <View style={{ flexDirection: "row" }}>
          {/* Cột tên cố định */}
          <View style={{ width: NAME_COL, gap: GAP, paddingTop: 34 }}>
            {data.members.map((m) => (
              <View key={m.id} style={{ height: CELL, alignItems: "center", justifyContent: "center" }}>
                <Avatar name={m.name} id={m.id} size={28} />
                <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 10, maxWidth: NAME_COL - 4 }}>
                  {m.id === meId ? "Me" : m.name}
                </Text>
              </View>
            ))}
          </View>
          {/* Lưới ngày cuộn ngang, hôm nay ở bên phải */}
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: false })}
          >
            <View style={{ gap: GAP }}>
              <View style={{ flexDirection: "row", gap: GAP, height: 30 }}>
                {data.days.map((d) => (
                  <View key={d} style={{ width: CELL, alignItems: "center" }}>
                    <Text style={{ color: d === data.today ? colors.primary : colors.muted, fontSize: 10 }}>{weekdayLabel(d)}</Text>
                    <Text style={{ color: d === data.today ? colors.primary : colors.muted, fontSize: 12, fontWeight: "700" }}>
                      {Number(d.slice(8))}
                    </Text>
                  </View>
                ))}
              </View>
              {data.members.map((m) => (
                <View key={m.id} style={{ flexDirection: "row", gap: GAP }}>
                  {data.days.map((d) => {
                    const list = data.cells[`${m.id}|${d}`];
                    const last = list?.[list.length - 1];
                    if (!last) {
                      return (
                        <View
                          key={d}
                          style={[
                            s.cell,
                            d === data.today
                              ? { borderWidth: 1, borderStyle: "dashed", borderColor: "#ffffff30" }
                              : { backgroundColor: "#262626b0" },
                          ]}
                        />
                      );
                    }
                    return (
                      <Pressable key={d} onPress={() => setOpen({ name: m.name, id: m.id, date: d, list })}>
                        <Photo id={last.id} size="thumb" style={s.cell} />
                        {list.length > 1 && (
                          <View style={s.count}>
                            <Text style={{ color: "white", fontSize: 9, fontWeight: "700" }}>{list.length}</Text>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </ScrollView>

      <Modal visible={!!open} animationType="slide" onRequestClose={() => setOpen(null)} presentationStyle="fullScreen">
        {open && (
          <SafeAreaView style={{ flex: 1, backgroundColor: "#000" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14 }}>
              <Avatar name={open.name} id={open.id} />
              <View style={{ flex: 1 }}>
                <Text style={styles.h2}>{open.name}</Text>
                <Text style={styles.muted}>
                  {weekdayLabel(open.date)}, {open.date.split("-").reverse().join("/")}
                </Text>
              </View>
              <Button title="Close" variant="ghost" onPress={() => setOpen(null)} />
            </View>
            <ScrollView contentContainerStyle={{ padding: 12, gap: 20 }}>
              {[...open.list].reverse().map((c) => (
                <View key={c.id} style={{ gap: 8 }}>
                  <View>
                    <Photo id={c.id} style={{ width: "100%", aspectRatio: 1, borderRadius: radius.xl }} />
                    {c.caption ? (
                      <View style={{ position: "absolute", left: 0, right: 0, bottom: 14, alignItems: "center" }}>
                        <Text style={s.caption}>{c.caption}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <SkillBadge skill={c.skill} minutes={c.minutes} />
                    <Text style={styles.muted}>{relativeTime(c.createdAt)}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <View style={[styles.card, { flex: 1, gap: 4 }]}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800" }}>🔥 {value}</Text>
      <Text style={[styles.muted, { fontSize: 12 }]}>{hint}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  banner: { backgroundColor: colors.secondary, borderRadius: radius.lg, padding: 14 },
  cell: { width: CELL, height: CELL, borderRadius: 10 },
  count: { position: "absolute", right: 3, bottom: 3, backgroundColor: "#000000b0", borderRadius: 999, paddingHorizontal: 4 },
  caption: { color: "white", backgroundColor: "#000000a0", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, overflow: "hidden" },
});
