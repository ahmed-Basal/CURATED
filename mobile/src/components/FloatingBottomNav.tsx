import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Heart, Home, Package, ShoppingBag, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectIsAuthenticated } from "@/store/slices/authSlice";
import { selectBasketItemCount } from "@/store/slices/basketSlice";
import { openBagDrawer } from "@/store/slices/uiSlice";
import { colors, fonts, radii, shadows } from "@/theme/tokens";

export function FloatingBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const bagCount = useAppSelector(selectBasketItemCount);

  const isHome = pathname === "/" || pathname === "/index";
  const isFav = pathname.startsWith("/favorites");
  const isOrders = pathname.startsWith("/orders");
  const isAccount = pathname.startsWith("/account") || pathname.startsWith("/admin");

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: Math.max(14, insets.bottom + 8) }]}
    >
      <View style={styles.pill}>
        <Pressable
          onPress={() => router.replace("/")}
          style={[styles.item, isHome && styles.itemActive]}
          accessibilityLabel="Storefront"
        >
          <Home size={18} color={isHome ? colors.inkPrimary : "#D4D4D8"} />
        </Pressable>

        <Pressable
          onPress={() => router.replace("/favorites")}
          style={[styles.item, isFav && styles.itemActive]}
          accessibilityLabel="Favorites"
        >
          <Heart size={18} color={isFav ? colors.inkPrimary : "#D4D4D8"} />
        </Pressable>

        <Pressable
          onPress={() =>
            isAuthenticated ? dispatch(openBagDrawer()) : router.push("/auth/login")
          }
          style={styles.item}
          accessibilityLabel="Shopping bag"
        >
          <View style={styles.bagWrap}>
            <ShoppingBag size={18} color="#D4D4D8" />
            {bagCount > 0 ? (
              <View style={styles.dot}>
                <Text style={styles.dotText}>{bagCount > 9 ? "9+" : bagCount}</Text>
              </View>
            ) : null}
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.replace("/orders")}
          style={[styles.item, isOrders && styles.itemActive]}
          accessibilityLabel="Orders"
        >
          <Package size={18} color={isOrders ? colors.inkPrimary : "#D4D4D8"} />
        </Pressable>

        <Pressable
          onPress={() => router.replace("/account")}
          style={[styles.item, isAccount && styles.itemActive]}
          accessibilityLabel="Account"
        >
          <User size={18} color={isAccount ? colors.inkPrimary : "#D4D4D8"} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 40,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    padding: 6,
    ...shadows.floatingNav,
  },
  item: {
    width: 48,
    height: 40,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  itemActive: {
    backgroundColor: colors.white,
  },
  bagWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  dotText: {
    fontFamily: fonts.sansBold,
    fontSize: 9,
    color: colors.white,
  },
});
