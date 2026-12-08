import React, { useEffect } from "react";
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import {
  BodoniModa_400Regular,
  BodoniModa_500Medium,
  BodoniModa_600SemiBold,
} from "@expo-google-fonts/bodoni-moda";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  useFonts,
} from "@expo-google-fonts/manrope";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { BagDrawerModal } from "@/components/BagDrawerModal";
import { BootstrapGate } from "@/components/BootstrapGate";
import { ToastBanner } from "@/components/ToastBanner";
import { store } from "@/store/index";
import { colors } from "@/theme/tokens";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 540;
  const [fontsLoaded] = useFonts({
    BodoniModa_400Regular,
    BodoniModa_500Medium,
    BodoniModa_600SemiBold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.inkPrimary} />
      </View>
    );
  }

  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <SafeAreaProvider>
          <BootstrapGate>
            <StatusBar style="dark" />
            <View style={isDesktopWeb ? styles.desktopBackdrop : styles.fullRoot}>
              <View style={isDesktopWeb ? styles.phoneFrame : styles.fullRoot}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.canvas },
                  }}
                />
                <BagDrawerModal />
                <ToastBanner />
              </View>
            </View>
          </BootstrapGate>
        </SafeAreaProvider>
      </Provider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  fullRoot: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  desktopBackdrop: {
    flex: 1,
    backgroundColor: colors.stone,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
  },
  phoneFrame: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    backgroundColor: colors.canvas,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.borderHover,
    overflow: "hidden",
    ...(Platform.OS === "web"
      ? ({ boxShadow: "0 24px 60px rgba(26, 28, 30, 0.16)" } as object)
      : {}),
  },
});
