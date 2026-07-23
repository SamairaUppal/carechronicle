import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ClerkProvider, useAuth } from '@clerk/clerk-expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setBaseUrl } from '@workspace/api-client-react';
import { setAuthTokenGetter, apiJson } from '@/lib/api';
import { ThemeProvider, useTheme, type ThemeMode } from '@/context/ThemeContext';

// Set the API base URL immediately — Expo bundles run outside the web proxy
// so they need an absolute URL to reach the backend.
setBaseUrl(`https://${process.env.EXPO_PUBLIC_DOMAIN}`);

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

// Clerk token cache backed by AsyncStorage (cross-platform, no native build needed)
const tokenCache = {
  async getToken(key: string) {
    return AsyncStorage.getItem(key);
  },
  async saveToken(key: string, value: string) {
    await AsyncStorage.setItem(key, value);
  },
  async clearToken(key: string) {
    return AsyncStorage.removeItem(key);
  },
};

// Wires Clerk's getToken into our apiFetch helper, syncs the user with our DB,
// and loads the saved theme preference.
function AuthBridge() {
  const { getToken, isSignedIn } = useAuth();
  const { setThemeMode } = useTheme();

  useEffect(() => {
    setAuthTokenGetter(async () => {
      if (!isSignedIn) return null;
      try { return await getToken(); } catch { return null; }
    });
  }, [getToken, isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) return;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        // Sync user to DB
        await fetch(`https://${process.env.EXPO_PUBLIC_DOMAIN}/api/users/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        });
        // Load saved theme preference
        const settings = await apiJson<{ theme?: string }>('/api/settings');
        if (settings.theme === 'light' || settings.theme === 'dark') {
          setThemeMode(settings.theme as ThemeMode);
        }
      } catch {
        // Non-fatal
      }
    })();
  }, [isSignedIn]);

  return null;
}

function RootLayoutNav() {
  return (
    <Stack screenOptions={{ headerBackTitle: 'Back' }}>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="conversation/[id]"
        options={{ headerBackTitle: 'Chats', headerShown: true }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Clerk publishable key — loaded from the API server (safe: public key)
  const [clerkKey, setClerkKey] = useState<string>(
    process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? ''
  );
  const [keyLoading, setKeyLoading] = useState(!process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY);

  useEffect(() => {
    if (clerkKey) return;
    fetch(`https://${process.env.EXPO_PUBLIC_DOMAIN}/api/config`)
      .then((r) => r.json())
      .then((data: { clerkPublishableKey?: string }) => {
        if (data.clerkPublishableKey) setClerkKey(data.clerkPublishableKey);
      })
      .catch(() => {})
      .finally(() => setKeyLoading(false));
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && !keyLoading) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, keyLoading]);

  if ((!fontsLoaded && !fontError) || keyLoading) return null;
  if (!clerkKey) {
    // Couldn't fetch key — show a minimal error
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0F1729' }}>
        <ActivityIndicator color="#1FADAD" />
      </View>
    );
  }

  return (
    <ThemeProvider>
    <SafeAreaProvider>
      <ClerkProvider publishableKey={clerkKey} tokenCache={tokenCache}>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <KeyboardProvider>
                <AuthBridge />
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </QueryClientProvider>
        </ErrorBoundary>
      </ClerkProvider>
    </SafeAreaProvider>
    </ThemeProvider>
  );
}
