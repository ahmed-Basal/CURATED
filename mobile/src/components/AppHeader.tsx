import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { MessageCircle, ShieldCheck, ShoppingBag } from "lucide-react-native";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectIsAdmin, selectIsAuthenticated } from "@/store/slices/authSlice";
import { selectBasketItemCount } from "@/store/slices/basketSlice";
import { openBagDrawer } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

interface AppHeaderProps {
  title?: string;
  showBack?: boolean;
}

export function AppHeader({ title, showBack }: AppHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isAdmin = useAppSelector(selectIsAdmin);
  const bagCount = useAppSelector(selectBasketItemCount);
  const onAdminRoute = pathname.startsWith("/admin");

  return (
    <View style={styles.container}>
      <View style={styles.left}>
        {showBack ? (
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push("/")} hitSlop={6}>
            <Text style={styles.brand} numberOfLines={1}>
              CURATED
            </Text>
            <Text style={styles.tagline} numberOfLines={1}>
              ATELIER · GALLERY MINIMAL
            </Text>
          </Pressable>
        )}
      </View>

      {title && showBack ? (
        <Text style={styles.centerTitle} numberOfLines={1}>
          {title}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {isAdmin && !onAdminRoute ? (
          <Pressable
            onPress={() => router.push("/admin")}
            style={styles.adminPill}
            accessibilityLabel="Admin dashboard"
          >
            <ShieldCheck size={13} color={colors.white} />
            <Text style={styles.adminPillText}>Admin</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => (isAuthenticated ? router.push("/chat") : router.push("/auth/login"))}
          style={styles.iconBtn}
          accessibilityLabel="Live concierge chat"
        >
          <MessageCircle size={18} color={colors.inkPrimary} />
        </Pressable>

        <Pressable
          onPress={() =>
            isAuthenticated ? dispatch(openBagDrawer()) : router.push("/auth/login")
          }
          style={styles.iconBtn}
          accessibilityLabel="Shopping bag"
        >
          <ShoppingBag size={18} color={colors.inkPrimary} />
          {bagCount > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{bagCount > 99 ? "99+" : bagCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.canvas,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  left: {
    flexShrink: 1,
  },
  brand: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 18,
    letterSpacing: 2.2,
    color: colors.inkPrimary,
  },
  tagline: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 8,
    letterSpacing: 1.3,
    color: colors.inkMuted,
    marginTop: 1,
  },
  backBtn: {
    paddingVertical: 4,
    paddingRight: 8,
  },
  backText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.inkPrimary,
  },
  centerTitle: {
    fontFamily: fonts.editorialMedium,
    fontSize: 17,
    letterSpacing: 0.6,
    color: colors.inkPrimary,
    flex: 1,
    textAlign: "center",
    marginHorizontal: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  adminPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  adminPillText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 11,
    color: colors.white,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: radii.pill,
    backgroundColor: colors.inkPrimary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    fontFamily: fonts.sansBold,
    fontSize: 9,
    color: colors.white,
  },
});
