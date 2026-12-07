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
import { extractApiErrorMessage, useRegisterMutation } from "@/store/api/curatedApi";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function RegisterScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [register, { isLoading }] = useRegisterMutation();

  const [displayName, setDisplayName] = useState("");
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!displayName.trim() || !userName.trim() || !email.trim() || !password) {
      setErrorMsg("All fields are required.");
      return;
    }
    try {
      await register({
        displayName: displayName.trim(),
        userName: userName.trim(),
        email: email.trim(),
        password,
      }).unwrap();
      dispatch(
        showToast({ message: "Verification code sent to your email.", tone: "success" })
      );
      router.replace({
        pathname: "/auth/activate",
        params: { email: email.trim() },
      });
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Registration failed."));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Create Account" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.eyebrow}>NEW CLIENT</Text>
          <Text style={styles.title}>Join the Atelier</Text>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>FULL NAME</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Layla Mansour"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>USERNAME</Text>
            <TextInput
              value={userName}
              onChangeText={setUserName}
              placeholder="layla.atelier"
              placeholderTextColor={colors.inkMuted}
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="layla@domain.com"
              placeholderTextColor={colors.inkMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Min 6 chars with uppercase & number"
              placeholderTextColor={colors.inkMuted}
              secureTextEntry
              style={styles.input}
            />
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={isLoading}
            style={[styles.primaryBtn, isLoading && { opacity: 0.6 }]}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Create Account</Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => router.replace("/auth/login")}
            style={styles.secondaryLink}
          >
            <Text style={styles.secondaryLinkText}>
              Already registered? Sign In
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.xl, gap: 14, paddingBottom: 48 },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.taupe,
  },
  title: { fontFamily: fonts.editorialSemiBold, fontSize: 28, color: colors.inkPrimary },
  errorBox: {
    backgroundColor: colors.terracottaBg,
    borderRadius: radii.md,
    padding: 12,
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
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.white },
  secondaryLink: { alignItems: "center", paddingVertical: 8 },
  secondaryLinkText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkSecondary },
});
