import { Link, router, useLocalSearchParams } from "expo-router";
import { InstallHint } from "@/components/install-hint";
import { useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { errorMessage } from "@/lib/api";
import { API_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { Button, ErrorText, Input, styles } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { signIn, signUp } = useSession();
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (mode === "signup" && !name.trim()) return setError("Enter a display name");
    if (password.length < 8) return setError("Password must be at least 8 characters");
    setPending(true);
    try {
      if (mode === "login") await signIn(email.trim(), password);
      else await signUp(name.trim(), email.trim(), password);
      // Đến từ link mời thì quay lại màn tham gia nhóm
      router.replace(invite ? `/join/${invite}` : "/");
    } catch (e) {
      setError(errorMessage(e));
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center", marginBottom: 16, gap: 6 }}>
            <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 30 }}>📸</Text>
            </View>
            <Text style={styles.h1}>Streakly</Text>
            <Text style={styles.muted}>One photo a day, study together</Text>
          </View>
          <InstallHint />

          {mode === "signup" && <Input label="Display name" value={name} onChangeText={setName} maxLength={30} autoComplete="name" />}
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            onSubmitEditing={submit}
          />
          <ErrorText>{error}</ErrorText>
          <Button title={mode === "login" ? "Sign in" : "Create account"} onPress={submit} loading={pending} />

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}>
            <Text style={styles.muted}>{mode === "login" ? "No account yet?" : "Already have an account?"}</Text>
            <Link
              replace
              href={{ pathname: mode === "login" ? "/signup" : "/login", params: invite ? { invite } : {} }}
              style={{ color: colors.primary, fontWeight: "700" }}
            >
              {mode === "login" ? "Sign up" : "Sign in"}
            </Link>
          </View>
          <Text onPress={() => Linking.openURL(`${API_URL}/privacy`)} style={[styles.muted, { textAlign: "center", fontSize: 12, marginTop: 24 }]}>
            Privacy Policy
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
