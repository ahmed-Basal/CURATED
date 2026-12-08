import React, { useEffect, useState } from "react";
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
import { LogOut, MessageCircle, ShieldCheck, User } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { NativeBridgeCard } from "@/components/NativeBridgeCard";
import {
  extractApiErrorMessage,
  useChangePasswordMutation,
  useLogoutMutation,
  useUpdateAddressMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsAuthenticated,
  selectIsHydratingSession,
  selectRefreshToken,
} from "@/store/slices/authSlice";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function AccountScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isHydrating = useAppSelector(selectIsHydratingSession);
  const user = useAppSelector(selectCurrentUser);
  const isAdmin = useAppSelector(selectIsAdmin);
  const refreshToken = useAppSelector(selectRefreshToken);

  const [updateAddress, { isLoading: savingAddr }] = useUpdateAddressMutation();
  const [changePassword, { isLoading: savingPass }] = useChangePasswordMutation();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [zipCode, setZipCode] = useState("");

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (user?.address) {
      setFirstName(user.address.firstName);
      setLastName(user.address.lastName);
      setStreet(user.address.street);
      setCity(user.address.city);
      setStateVal(user.address.state);
      setZipCode(user.address.zipCode);
    }
  }, [user]);

  const handleSaveAddress = async () => {
    try {
      await updateAddress({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        street: street.trim(),
        city: city.trim(),
        state: stateVal.trim(),
        zipCode: zipCode.trim(),
      }).unwrap();
      dispatch(showToast({ message: "Shipping address saved", tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not update address."),
          tone: "error",
        })
      );
    }
  };

  const handleChangePassword = async () => {
    if (!user || !oldPassword || !newPassword) return;
    try {
      await changePassword({
        email: user.email,
        oldPassword,
        newPassword,
      }).unwrap();
      setOldPassword("");
      setNewPassword("");
      dispatch(showToast({ message: "Password changed successfully", tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not change password."),
          tone: "error",
        })
      );
    }
  };

  const handleLogout = async () => {
    await logout({ token: refreshToken }).unwrap().catch(() => undefined);
    dispatch(showToast({ message: "Signed out" }));
    router.replace("/");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader />

      {isHydrating ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator size="large" color={colors.inkPrimary} />
        </View>
      ) : !isAuthenticated || !user ? (
        <View style={styles.emptyBox}>
          <User size={36} color={colors.taupe} />
          <Text style={styles.emptyTitle}>Client Account</Text>
          <Text style={styles.emptyCopy}>
            Sign in to manage your saved address, track orders, and chat with our concierge.
          </Text>
          <Pressable
            onPress={() => router.push("/auth/login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/auth/register")}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Create Account</Text>
          </Pressable>
          <View style={{ width: "100%", marginTop: 10 }}>
            <NativeBridgeCard />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(user.displayName || user.email).slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user.displayName}</Text>
              <Text style={styles.email}>{user.email}</Text>
              <View style={styles.rolesRow}>
                {user.roles.map((role) => (
                  <View key={role} style={styles.rolePill}>
                    <Text style={styles.roleText}>{role}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.quickRow}>
            <Pressable
              onPress={() => router.push("/chat")}
              style={styles.quickCard}
            >
              <MessageCircle size={18} color={colors.inkPrimary} />
              <Text style={styles.quickLabel}>Live Concierge</Text>
            </Pressable>

            {isAdmin ? (
              <Pressable
                onPress={() => router.push("/admin")}
                style={[styles.quickCard, styles.quickAdmin]}
              >
                <ShieldCheck size={18} color={colors.white} />
                <Text style={[styles.quickLabel, { color: colors.white }]}>
                  Admin Center
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Saved Shipping Address</Text>
            <View style={styles.row2}>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={street}
              onChangeText={setStreet}
              placeholder="Street"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
            <View style={styles.row2}>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="City"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={stateVal}
                onChangeText={setStateVal}
                placeholder="State"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={zipCode}
              onChangeText={setZipCode}
              placeholder="ZIP Code"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
            <Pressable
              onPress={handleSaveAddress}
              disabled={savingAddr}
              style={styles.primaryBtn}
            >
              {savingAddr ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Save Address</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Security · Change Password</Text>
            <TextInput
              value={oldPassword}
              onChangeText={setOldPassword}
              placeholder="Current password"
              placeholderTextColor={colors.inkMuted}
              secureTextEntry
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
              onPress={handleChangePassword}
              disabled={savingPass}
              style={styles.outlineBtn}
            >
              <Text style={styles.outlineBtnText}>
                {savingPass ? "Updating..." : "Update Password"}
              </Text>
            </Pressable>
          </View>

          <NativeBridgeCard />

          <Pressable
            onPress={handleLogout}
            disabled={loggingOut}
            style={styles.logoutBtn}
          >
            <LogOut size={16} color={colors.terracotta} />
            <Text style={styles.logoutText}>
              {loggingOut ? "Signing out..." : "Sign Out"}
            </Text>
          </Pressable>
        </ScrollView>
      )}

      <FloatingBottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: spacing.lg, paddingBottom: 112, gap: 16 },
  emptyBox: {
    flex: 1,
    padding: spacing.xxxl,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: { fontFamily: fonts.editorialMedium, fontSize: 22, color: colors.inkPrimary },
  emptyCopy: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: colors.hero,
    borderRadius: radii.lg,
    padding: spacing.xl,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: radii.pill,
    backgroundColor: colors.taupe,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: fonts.editorialSemiBold, fontSize: 24, color: colors.white },
  name: { fontFamily: fonts.editorialSemiBold, fontSize: 22, color: colors.white },
  email: { fontFamily: fonts.sansRegular, fontSize: 12.5, color: colors.heroCopy },
  rolesRow: { flexDirection: "row", gap: 6, marginTop: 6 },
  rolePill: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  roleText: { fontFamily: fonts.sansSemiBold, fontSize: 10.5, color: colors.white },
  quickRow: { flexDirection: "row", gap: 10 },
  quickCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.stone,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
  quickAdmin: { backgroundColor: colors.inkPrimary },
  quickLabel: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  sectionTitle: { fontFamily: fonts.editorialSemiBold, fontSize: 18, color: colors.inkPrimary },
  row2: { flexDirection: "row", gap: 10 },
  input: {
    minWidth: 0,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: fonts.sansRegular,
    fontSize: 13.5,
    color: colors.inkPrimary,
  },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingHorizontal: 24,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.white },
  secondaryBtn: { paddingVertical: 10 },
  secondaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  outlineBtn: {
    borderWidth: 1,
    borderColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingVertical: 12,
    alignItems: "center",
  },
  outlineBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.terracottaBg,
    borderRadius: radii.pill,
    paddingVertical: 13,
  },
  logoutText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.terracotta },
});
