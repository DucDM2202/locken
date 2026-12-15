import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { Button, Center, ErrorText, styles } from "@/components/ui";
import { api, errorMessage, type InvitePreview } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

/** Mở từ link mời https://<server>/join/CODE hoặc streakly://join/CODE */
export default function Join() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { me, refresh, setGroupId } = useSession();
  const [data, setData] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!me || !code) return;
    api<InvitePreview>(`/api/invites/${code}`).then(setData, (e) => setError(errorMessage(e)));
  }, [me, code]);

  if (!me) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Center>
          <Text style={{ fontSize: 44 }}>📚</Text>
          <Text style={styles.h2}>You&apos;re invited to a study group</Text>
          <Text style={[styles.muted, { textAlign: "center" }]}>Sign in or create an account to join.</Text>
          <Button title="Create account" style={{ alignSelf: "stretch" }} onPress={() => router.replace({ pathname: "/signup", params: { invite: code } })} />
          <Button title="I already have an account" variant="outline" style={{ alignSelf: "stretch" }} onPress={() => router.replace({ pathname: "/login", params: { invite: code } })} />
        </Center>
      </SafeAreaView>
    );
  }

  async function join() {
    setPending(true);
    try {
      const g = await api<{ id: string }>("/api/groups/join", { method: "POST", json: { code } });
      setGroupId(g.id);
      await refresh();
      router.replace("/feed");
    } catch (e) {
      setError(errorMessage(e));
      setPending(false);
    }
  }

  if (!data) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Center>
          {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator color={colors.primary} />}
          {error && <Button title="Back to home" variant="outline" onPress={() => router.replace("/")} />}
        </Center>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 10, flexGrow: 1 }}>
        <View style={{ alignItems: "center", gap: 4, marginVertical: 20 }}>
          <Text style={{ fontSize: 48 }}>📚</Text>
          <Text style={styles.h1}>{data.group.name}</Text>
          <Text style={styles.muted}>{data.members.length} {data.members.length === 1 ? "member" : "members"}</Text>
        </View>
        {data.members.map((m) => (
          <View key={m.id} style={[styles.card, { flexDirection: "row", alignItems: "center", padding: 10 }]}>
            <Avatar name={m.name} id={m.id} />
            <Text style={[styles.text, { flex: 1 }]}>{m.name}</Text>
            {m.role === "owner" && <Text style={styles.muted}>owner</Text>}
          </View>
        ))}
        <View style={{ flex: 1 }} />
        <ErrorText>{error}</ErrorText>
        {data.isMember ? (
          <Button
            title="You're already in this group. Open feed"
            onPress={() => {
              setGroupId(data.group.id);
              router.replace("/feed");
            }}
          />
        ) : (
          <Button title="Join group" onPress={join} loading={pending} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
