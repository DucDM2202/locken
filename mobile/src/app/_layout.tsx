import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.primary, text: colors.text },
};

function RootStack() {
  const { ready, me } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  const loggedIn = !!me;
  const hasGroup = (me?.groups.length ?? 0) > 0;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: "fade" }}>
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn}>
        <Stack.Protected guard={hasGroup}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="checkin/[id]" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="messages/index" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="messages/[userId]" options={{ animation: "slide_from_right" }} />
        </Stack.Protected>
        <Stack.Screen name="groups/new" />
      </Stack.Protected>
      {/* Link mời mở được cả khi chưa đăng nhập: màn này tự hướng dẫn đăng nhập */}
      <Stack.Screen name="join/[code]" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <SessionProvider>
          <StatusBar style="light" />
          <RootStack />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
