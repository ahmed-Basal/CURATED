import React, { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { dismissToast, selectToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, shadows } from "@/theme/tokens";

export function ToastBanner() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const toast = useAppSelector(selectToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      dispatch(dismissToast());
    }, 3200);
    return () => clearTimeout(timer);
  }, [toast, dispatch]);

  if (!toast) return null;

  const bg =
    toast.tone === "success"
      ? colors.sage
      : toast.tone === "error"
        ? colors.terracotta
        : colors.inkPrimary;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { top: Math.max(14, insets.top + 8) }]}
    >
      <Pressable
        onPress={() => dispatch(dismissToast())}
        style={[styles.pill, { backgroundColor: bg }]}
      >
        <Text style={styles.text} numberOfLines={2}>
          {toast.message}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
    zIndex: 100,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radii.pill,
    maxWidth: 380,
    ...shadows.floatingNav,
  },
  text: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.white,
    textAlign: "center",
  },
});
