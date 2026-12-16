import { showAlert } from "@/lib/alert";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, ScrollView, Share, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "@/components/avatar";
import { AvatarEditor } from "@/components/avatar-editor";
import { ReminderSetting } from "@/components/reminder-setting";
import { REMINDERS_SUPPORTED } from "@/lib/reminders";
import { Button, ErrorText, Input, styles } from "@/components/ui";
import { api, errorMessage, saveToken, type Group } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function MeScreen() {
  const { me, refresh, signOut } = useSession();
  const [name, setName] = useState(me?.user.name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!me) return null;

  async function saveName() {
    setSavingName(true);
    try {
      await api("/api/me", { method: "PATCH", json: { name } });
      await refresh();
    } catch (e) {
      showAlert("Couldn't save", errorMessage(e));
    } finally {
      setSavingName(false);
    }
  }

  function share(g: Group) {
    const url = `${API_URL}/join/${g.inviteCode}`;
    void Share.share({ message: `Join "${g.name}" and study with me on Streakly! ${url}` });
  }

  function leave(g: Group) {
    showAlert(`Leave "${g.name}"?`, undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Leave group",
        style: "destructive",
        onPress: async () => {
          try {
            await api(`/api/groups/${g.id}/membership`, { method: "DELETE" });
            await refresh();
          } catch (e) {
            showAlert("Couldn't leave the group", errorMessage(e));
          }
        },
      },
    ]);
  }

  async function deleteAccount() {
    setDeleteError(null);
    setPending(true);
    try {
      await api("/api/auth/delete-user", { method: "POST", json: { password } });
      await saveToken(null);
      await refresh();
    } catch (e) {
      setDeleteError(errorMessage(e));
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 22 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8 }}>
          <Avatar name={me.user.name} id={me.user.id} avatar={me.user.avatar} size={56} />
          <View style={{ flex: 1 }}>
            <Text style={styles.h1} numberOfLines={1}>
              {me.user.name}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {me.user.email}
            </Text>
          </View>
          <View style={{ backgroundColor: "#f5c51826", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ color: colors.primary, fontWeight: "800" }}>🔥 {me.streak}</Text>
          </View>
        </View>

        <View style={{ gap: 10 }}>
          <Text style={styles.h2}>My groups</Text>
          {me.groups.map((g) => (
            <View key={g.id} style={styles.card}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={[styles.h2, { flex: 1 }]} numberOfLines={1}>
                  {g.name}
                </Text>
                <Text style={styles.muted}>{g.memberCount}/10 members</Text>
              </View>
              <Pressable onPress={() => share(g)} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.secondary, borderRadius: 12, padding: 12 }}>
                <Text style={{ color: colors.text, fontFamily: "monospace", letterSpacing: 4, fontSize: 16, flex: 1 }}>{g.inviteCode}</Text>
                <Ionicons name="share-social-outline" size={20} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: "700" }}>Invite</Text>
              </Pressable>
              <Text onPress={() => leave(g)} style={[styles.muted, { textAlign: "right", fontSize: 12 }]}>
                Leave group
              </Text>
            </View>
          ))}
          <Button title="+ Create or join another group" variant="outline" onPress={() => router.push("/groups/new")} />
        </View>

        <View style={{ gap: 10 }}>
          <Text style={styles.h2}>Profile</Text>
          <AvatarEditor />
          <Input label="Display name" value={name} onChangeText={setName} maxLength={30} />
          <Button title="Save" variant="secondary" onPress={saveName} loading={savingName} disabled={!name.trim() || name === me.user.name} />
        </View>

        {/* Web app (iPhone) không có thông báo hẹn giờ */}
        {REMINDERS_SUPPORTED && (
          <View style={{ gap: 10 }}>
            <Text style={styles.h2}>Notifications</Text>
            <ReminderSetting />
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
          {!deleting ? (
            <Text onPress={() => setDeleting(true)} style={[styles.muted, { textAlign: "center", fontSize: 13 }]}>
              Delete account
            </Text>
          ) : (
            <View style={[styles.card, { borderWidth: 1, borderColor: "#ff6b6b66" }]}>
              <Text style={{ color: colors.danger, fontWeight: "700" }}>Permanently delete your account?</Text>
              <Text style={styles.muted}>All your photos, check-ins, reactions and group memberships will be deleted right away. This can&apos;t be undone.</Text>
              <Input value={password} onChangeText={setPassword} secureTextEntry placeholder="Enter your password to confirm" />
              <ErrorText>{deleteError}</ErrorText>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button title="Cancel" variant="secondary" onPress={() => setDeleting(false)} style={{ flex: 1 }} />
                <Button title="Delete account" variant="danger" onPress={deleteAccount} loading={pending} disabled={!password} style={{ flex: 1 }} />
              </View>
            </View>
          )}
          <Text onPress={() => Linking.openURL(`${API_URL}/privacy`)} style={[styles.muted, { textAlign: "center", fontSize: 12, marginTop: 8 }]}>
            Privacy Policy
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
