import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Cpu, Smartphone, Wifi, Zap } from "lucide-react-native";
import {
  checkNativeNetwork,
  getNativeDeviceProfile,
  triggerNativeHaptic,
  type NativeDeviceProfile,
} from "@/services/nativeBridge";
import { useAppDispatch } from "@/store/hooks";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export function NativeBridgeCard() {
  const dispatch = useAppDispatch();
  const [profile, setProfile] = useState<NativeDeviceProfile>(() => getNativeDeviceProfile());
  const [isOnline, setIsOnline] = useState<boolean>(() => checkNativeNetwork());

  useEffect(() => {
    setProfile(getNativeDeviceProfile());
    setIsOnline(checkNativeNetwork());
  }, []);

  const handleTestHaptic = async () => {
    const online = checkNativeNetwork();
    setIsOnline(online);
    const fired = await triggerNativeHaptic("success");
    dispatch(
      showToast({
        message: fired
          ? `Native haptic triggered (${profile.nativeEngine})`
          : `Haptic simulated in ${profile.nativeEngine}`,
        tone: "success",
      })
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Cpu size={16} color={colors.inkPrimary} />
          <Text style={styles.title}>Native Runtime & Device Bridge</Text>
        </View>
        <View
          style={[
            styles.badge,
            profile.isNativeBridgeActive ? styles.badgeNative : styles.badgeWeb,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              profile.isNativeBridgeActive ? styles.badgeTextNative : styles.badgeTextWeb,
            ]}
          >
            {profile.isNativeBridgeActive ? "Native JSI" : "Web Fallback"}
          </Text>
        </View>
      </View>

      <View style={styles.metaGrid}>
        <View style={styles.metaRow}>
          <Smartphone size={13} color={colors.inkMuted} />
          <Text style={styles.metaLabel}>Engine:</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {profile.nativeEngine}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Device:</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {profile.deviceModel} · {profile.osVersion}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Wifi size={13} color={isOnline ? colors.inkPrimary : colors.terracotta} />
          <Text style={styles.metaLabel}>Network:</Text>
          <Text
            style={[
              styles.metaValue,
              { color: isOnline ? colors.inkPrimary : colors.terracotta },
            ]}
          >
            {isOnline ? "Online" : "Offline"}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={() => void handleTestHaptic()}
        style={styles.hapticBtn}
        accessibilityRole="button"
        accessibilityLabel="Test Native Haptic"
      >
        <Zap size={14} color={colors.inkPrimary} />
        <Text style={styles.hapticBtnText}>Test Native Haptic</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 16,
    color: colors.inkPrimary,
    flexShrink: 1,
  },
  badge: {
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  badgeNative: {
    backgroundColor: colors.inkPrimary,
  },
  badgeWeb: {
    backgroundColor: colors.stone,
  },
  badgeText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
  },
  badgeTextNative: {
    color: colors.white,
  },
  badgeTextWeb: {
    color: colors.inkPrimary,
  },
  metaGrid: {
    gap: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.inkSecondary,
  },
  metaValue: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    color: colors.inkPrimary,
    flex: 1,
    minWidth: 0,
  },
  hapticBtn: {
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingVertical: 10,
    backgroundColor: colors.white,
  },
  hapticBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.inkPrimary,
  },
});
