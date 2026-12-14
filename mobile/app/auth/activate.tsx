import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import {
  extractApiErrorMessage,
  useActivateEmailMutation,
  useResendVerificationMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function ActivateEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();
  const dispatch = useAppDispatch();

  const [activateEmail, { isLoading }] = useActivateEmailMutation();
  const [resendVerification, { isLoading: isResending }] =
    useResendVerificationMutation();

  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleActivate = async () => {
    setErrorMsg(null);
    if (!email.trim() || !code.trim()) {
      setErrorMsg("Enter both your email and 6-digit verification code.");
      return;
    }
    try {
      const res = await activateEmail({ email: email.trim(), code: code.trim() }).unwrap();
      if (res.token) {
        dispatch(showToast({ message: "Email confirmed! Welcome to CURATED.", tone: "success" }));
        router.replace("/");
      } else {
        dispatch(showToast({ message: "Email confirmed! You can now sign in.", tone: "success" }));
        router.replace("/auth/login");
      }
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Invalid or expired code."));
    }
  };

  const handleResend = async () => {
    if (!email.trim()) return;
    try {
      await resendVerification({ email: email.trim() }).unwrap();
      dispatch(showToast({ message: "New 6-digit code sent.", tone: "success" }));
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Could not resend code."));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Verify Email" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>ACCOUNT ACTIVATION</Text>
        <Text style={styles.title}>Enter Verification Code</Text>
        <Text style={styles.copy}>
          Enter the 6-digit code emailed to your inbox (valid for 20 minutes).
        </Text>

        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email address"
          placeholderTextColor={colors.inkMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          style={styles.input}
        />

        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="6-digit code"
          placeholderTextColor={colors.inkMuted}
          keyboardType="number-pad"
          maxLength={6}
          style={[styles.input, styles.codeInput]}
        />

        <Pressable
          onPress={handleActivate}
          disabled={isLoading}
          style={styles.primaryBtn}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryBtnText}>Activate Account</Text>
          )}
        </Pressable>

        <Pressable
          onPress={handleResend}
          disabled={isResending}
          style={styles.secondaryBtn}
        >
          <Text style={styles.secondaryBtnText}>
            {isResending ? "Sending..." : "Resend Verification Code"}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.xl, gap: 14 },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.taupe,
  },
  title: { fontFamily: fonts.editorialSemiBold, fontSize: 26, color: colors.inkPrimary },
  copy: { fontFamily: fonts.sansRegular, fontSize: 13, color: colors.inkSecondary, lineHeight: 20 },
  errorBox: { backgroundColor: colors.terracottaBg, borderRadius: radii.md, padding: 12 },
  errorText: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.terracotta },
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
  codeInput: {
    fontFamily: fonts.sansBold,
    fontSize: 20,
    letterSpacing: 6,
    textAlign: "center",
  },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.white },
  secondaryBtn: { alignItems: "center", paddingVertical: 10 },
  secondaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
});
