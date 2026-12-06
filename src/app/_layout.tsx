// Uniwind + HeroUI Native styles (Wealthline theme tokens live in this file).
import '../global.css';
// Per-weight imports: the package root would bundle all 18 Inter files (~6 MB).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { useFonts } from 'expo-font';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { HeroUINativeProvider } from 'heroui-native';
import { Platform, Pressable, StatusBar, Text, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Account from '@/app/account';
import Admin from '@/app/admin';
import Compare from '@/app/compare';
import FightScreen from '@/app/fight';
import NotFound from '@/app/+not-found';
import Profile from '@/app/person/[slug]';
import TabsLayout from '@/app/(tabs)/_layout';

import { TopNav } from '@/components/app-tabs';
import { PlanetScene } from '@/components/planet/planet-scene';

import { ChatEngineStatus } from '@/components/chat-engine';
import { CurrencyProvider } from '@/lib/currency';
import { lastTab } from '@/lib/last-tab';
import { DataProvider } from '@/lib/data';
import { linking, navigationRef, router, syncLocation } from '@/lib/nav';
import { useWarmup } from '@/lib/warmup';
// Web: capture the browser's install prompt at start-up, before the Account screen exists.
import '@/lib/install';
// Web: lift an activation session out of the URL fragment before anything else reads the address.
import '@/lib/activation';
import { color, desktopBreakpoint, font, scrim } from '@/theme';

void SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator();

// Navigation paints its own background under screens; keep it clear so the planet shows through.
const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', text: color.text, primary: color.action, border: color.hairline },
};

export default function RootLayout() {
  // Desktop web: Stack screens above the tabs keep the site's top navigation instead of a back header.
  const desktopWeb = Platform.OS === 'web' && useWindowDimensions().width >= desktopBreakpoint;
  const topNav = desktopWeb ? { header: () => <TopNav /> } : null;
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, MaterialSymbols_400Regular });
  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);
  // A font failure falls back to the system face rather than blocking the app.
  if (!loaded && !error) return null;

  return (
    <SafeAreaProvider>
    <GestureHandlerRootView style={{ flex: 1 }}>
    <HeroUINativeProvider>
    <DataProvider>
      <CurrencyProvider>
      <NavigationContainer
        ref={navigationRef}
        theme={navTheme}
        linking={linking}
        onReady={syncLocation}
        onStateChange={syncLocation}
        documentTitle={{ formatter: () => 'Wealthline' }}>
      <StatusBar barStyle="light-content" />
      <Warmup />
      {/* One planet behind every screen; screens and headers are transparent glass over it. */}
      <PlanetScene />
      <Stack.Navigator
        screenOptions={{
          contentStyle: { backgroundColor: 'transparent' },
          headerTintColor: color.action,
          headerTitleStyle: { fontFamily: font.semibold, color: color.text },
          headerShadowVisible: false,
          // Content scrolls under the header, which frosts and tints what passes beneath and fades out at its bottom
          // edge instead of cutting it off (web: the ticker's scrim; iOS: the system's dark material; Android: a tint).
          headerTransparent: true,
          headerBackground: HeaderFrost,
          headerBlurEffect: Platform.OS === 'ios' ? 'systemChromeMaterialDark' : undefined,
          headerStyle: { backgroundColor: Platform.OS === 'android' ? 'rgba(4,6,11,0.86)' : 'transparent' },
          headerBackButtonDisplayMode: 'minimal',
        }}>
        <Stack.Screen name="tabs" component={TabsLayout} options={{ headerShown: false }} />
        <Stack.Screen
          name="person"
          component={Profile}
          options={{ title: '', headerLeft: (p) =>
            // Native keeps the system back button (and edge swipe); web has none, so it gets ours.
            Platform.OS === 'web' || !p.canGoBack ? <HeaderLink label={p.canGoBack || lastTab() !== '/' ? 'Back' : 'Rankings'} /> : undefined,
          ...topNav,
        }}
        />
        <Stack.Screen
          name="account"
          component={Account}
          options={{ presentation: 'modal', title: '', headerRight: () => <HeaderLink label="Done" />, ...topNav }}
        />
        <Stack.Screen name="admin" component={Admin} options={{ title: 'Admin', ...topNav }} />
        <Stack.Screen name="notFound" component={NotFound} options={{ title: 'Not found', ...topNav }} />
        <Stack.Screen
          name="fight"
          component={FightScreen}
          options={{ presentation: 'modal', title: '', headerRight: () => <HeaderLink label="Done" />, ...topNav }}
        />
        <Stack.Screen
          name="compare"
          component={Compare}
          options={{ presentation: 'modal', title: '', headerRight: () => <HeaderLink label="Done" />, ...topNav }}
        />
      </Stack.Navigator>
      <ChatEngineStatus />
      </NavigationContainer>
      </CurrencyProvider>
    </DataProvider>
    </HeroUINativeProvider>
    </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

/** Web header background: a dark tint and blur that fade out a little below the header's edge. */
function HeaderFrost() {
  return Platform.OS === 'web' ? <View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: -40 }, scrim('bottom') as object]} /> : null;
}

function Warmup() {
  useWarmup();
  return null;
}

/** Back/close for screens opened directly from a link, where there is no history to pop. */
function HeaderLink({ label }: { label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(lastTab()))}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, marginHorizontal: 8 }}>
      <Text style={{ fontFamily: font.semibold, fontSize: 17, color: color.action }}>{label}</Text>
    </Pressable>
  );
}
