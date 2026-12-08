import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import {
  extractApiErrorMessage,
  useLazyGetMeQuery,
  useLoginMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function LoginScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();
  const [fetchMe] = useLazyGetMeQuery();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg("Please enter your email and password.");
      return;
    }
    try {
      const res = await login({ email: email.trim(), password }).unwrap();
      if (!res.isAuthenticated) {
        setErrorMsg(res.message || "Invalid credentials.");
        return;
      }
      await fetchMe().unwrap();
      dispatch(showToast({ message: "Welcome back to CURATED", tone: "success" }));
      router.replace("/");
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Sign-in failed."));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Sign In" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <Text style={styles.eyebrow}>ATELIER ACCESS</Text>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to sync your Redis shopping bag, wishlist, orders, and private concierge.
            </Text>
          </View>

          <View style={styles.form}>
            {errorMsg ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>EMAIL</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@domain.com"
                placeholderTextColor={colors.inkMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>PASSWORD</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.inkMuted}
                secureTextEntry
                style={styles.input}
              />
            </View>

            <Pressable
              onPress={() => router.push("/auth/forgot-password")}
              style={styles.forgotLink}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>

            <Pressable
              onPress={handleSubmit}
              disabled={isLoading}
              style={[styles.primaryBtn, isLoading && { opacity: 0.6 }]}
            >
              {isLoading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Sign In</Text>
              )}
            </Pressable>

            <View style={styles.demoBox}>
              <Text style={styles.demoTitle}>DEMO ACCOUNTS (TAP TO QUICK-FILL)</Text>
              <View style={styles.demoRow}>
                <Pressable
                  onPress={() => {
                    setEmail("customer@shopping.com");
                    setPassword("Customer@123456");
                  }}
                  style={styles.demoPill}
                >
                  <Text style={styles.demoPillText}>Customer Demo</Text>
                  <Text style={styles.demoCredText}>customer@shopping.com</Text>
                  <Text style={styles.demoPassText}>Customer@123456</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setEmail("admin@shopping.com");
                    setPassword("Admin@123456");
                  }}
                  style={styles.demoPill}
                >
                  <Text style={styles.demoPillText}>Admin Demo</Text>
                  <Text style={styles.demoCredText}>admin@shopping.com</Text>
                  <Text style={styles.demoPassText}>Admin@123456</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>New to CURATED?</Text>
              <Pressable onPress={() => router.push("/auth/register")}>
                <Text style={styles.footerLink}>Create Account</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.xl, gap: 20, paddingBottom: 48 },
  heroCard: {
    backgroundColor: colors.hero,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: 6,
  },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.heroEyebrow,
  },
  title: { fontFamily: fonts.editorialSemiBold, fontSize: 30, color: colors.white },
  subtitle: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.heroCopy,
  },
  form: { gap: 14 },
  errorBox: {
    backgroundColor: colors.terracottaBg,
    borderRadius: radii.md,
    padding: 12,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorText: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.terracotta },
  field: { gap: 6 },
  label: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.5,
    color: colors.inkSecondary,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    height: 46,
    fontFamily: fonts.sansRegular,
    fontSize: 14,
    color: colors.inkPrimary,
  },
  forgotLink: { alignSelf: "flex-end" },
  forgotText: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.inkSecondary },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.white },
  demoBox: {
    marginTop: 8,
    backgroundColor: colors.stone,
    borderRadius: radii.md,
    padding: 14,
    gap: 10,
  },
  demoTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 1.5,
    color: colors.hero,
  },
  demoRow: { flexDirection: "row", gap: 10 },
  demoPill: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderHairline,
    gap: 2,
  },
  demoPillText: { fontFamily: fonts.sansBold, fontSize: 12, color: colors.inkPrimary },
  demoCredText: { fontFamily: fonts.sansRegular, fontSize: 10, color: colors.inkSecondary },
  demoPassText: { fontFamily: fonts.sansMedium, fontSize: 10, color: colors.inkMuted },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
  },
  footerText: { fontFamily: fonts.sansRegular, fontSize: 13, color: colors.inkSecondary },
  footerLink: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkPrimary },
});
