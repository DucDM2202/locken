import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, ErrorText, Input, styles } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function NewGroup() {
  const { me, refresh, setGroupId } = useSession();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasGroups = (me?.groups.length ?? 0) > 0;

  async function run(kind: "create" | "join") {
    setError(null);
    setPending(kind);
    try {
      const g =
        kind === "create"
          ? await api<{ id: string }>("/api/groups", { method: "POST", json: { name } })
          : await api<{ id: string }>("/api/groups/join", { method: "POST", json: { code } });
      setGroupId(g.id);
      await refresh();
      router.replace(kind === "create" ? "/me" : "/feed");
    } catch (e) {
      setError(errorMessage(e));
      setPending(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={styles.h1}>Study groups</Text>
          {hasGroups && <Button title="Close" variant="ghost" onPress={() => router.back()} />}
        </View>
        {!hasGroups && <Text style={styles.muted}>Hi {me?.user.name}! Create a new group or enter an invite code a friend sent you.</Text>}

        <Text style={[styles.h2, { marginTop: 8 }]}>Create a group</Text>
        <Input value={name} onChangeText={setName} placeholder="e.g. Study Squad" maxLength={50} />
        <Button title="Create group" onPress={() => run("create")} loading={pending === "create"} disabled={!name.trim()} />

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.cardBorder }} />
          <Text style={styles.muted}>or</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: colors.cardBorder }} />
        </View>

        <Text style={styles.h2}>Have an invite code?</Text>
        <Input
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          placeholder="K7Q2XM"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          style={{ letterSpacing: 4, fontFamily: "monospace" }}
        />
        <Button title="Join group" variant="outline" onPress={() => run("join")} loading={pending === "join"} disabled={code.trim().length < 4} />
        <ErrorText>{error}</ErrorText>
      </ScrollView>
    </SafeAreaView>
  );
}
