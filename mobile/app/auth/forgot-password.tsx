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
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import {
  extractApiErrorMessage,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [forgotPassword, { isLoading: isSending }] = useForgotPasswordMutation();
  const [resetPassword, { isLoading: isResetting }] = useResetPasswordMutation();

  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestCode = async () => {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg("Enter your account email.");
      return;
    }
    try {
      await forgotPassword({ email: email.trim() }).unwrap();
      setStep("reset");
      dispatch(showToast({ message: "Reset code sent to your email.", tone: "success" }));
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Could not request reset code."));
    }
  };

  const handleReset = async () => {
    setErrorMsg(null);
    if (!email.trim() || !code.trim() || !newPassword) {
      setErrorMsg("Fill out email, reset code, and new password.");
      return;
    }
    try {
      await resetPassword({
        email: email.trim(),
        code: code.trim(),
        newPassword,
      }).unwrap();
      dispatch(showToast({ message: "Password updated! Please sign in.", tone: "success" }));
      router.replace("/auth/login");
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, "Could not reset password."));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Reset Password" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>ACCOUNT RECOVERY</Text>
        <Text style={styles.title}>
          {step === "request" ? "Forgot Password" : "Set New Password"}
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

        {step === "reset" ? (
          <>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="Reset code"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="New password"
              placeholderTextColor={colors.inkMuted}
              secureTextEntry
              style={styles.input}
            />
            <Pressable
              onPress={handleReset}
              disabled={isResetting}
              style={styles.primaryBtn}
            >
              {isResetting ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Update Password</Text>
              )}
            </Pressable>
          </>
        ) : (
          <Pressable
            onPress={handleRequestCode}
            disabled={isSending}
            style={styles.primaryBtn}
          >
            {isSending ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.primaryBtnText}>Send Reset Code</Text>
            )}
          </Pressable>
        )}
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
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.white },
});
