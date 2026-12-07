import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChevronRight, Package } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { formatShortDate, formatUsd, resolveImageUrl } from "@/config/env";
import { useGetMyOrdersQuery } from "@/store/api/curatedApi";
import { useAppSelector } from "@/store/hooks";
import {
  selectIsAuthenticated,
  selectIsHydratingSession,
} from "@/store/slices/authSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

function statusTone(status: string) {
  const s = status.toLowerCase();
  if (s.includes("received") || s.includes("deliver") || s.includes("paid")) {
    return { bg: colors.sageBg, fg: colors.sage };
  }
  if (s.includes("fail") || s.includes("cancel")) {
    return { bg: colors.terracottaBg, fg: colors.terracotta };
  }
  return { bg: colors.amberBg, fg: colors.amber };
}

export default function OrdersScreen() {
  const router = useRouter();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isHydrating = useAppSelector(selectIsHydratingSession);
  const { data: orders = [], isLoading, isFetching, refetch } = useGetMyOrdersQuery(
    undefined,
    { skip: !isAuthenticated }
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader />

      {isHydrating ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator size="large" color={colors.inkPrimary} />
        </View>
      ) : !isAuthenticated ? (
        <View style={styles.emptyBox}>
          <Package size={36} color={colors.taupe} />
          <Text style={styles.emptyTitle}>Order History</Text>
          <Text style={styles.emptyCopy}>
            Sign in to view your order timeline, receipts, and shipping status.
          </Text>
          <Pressable
            onPress={() => router.push("/auth/login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          refreshing={isFetching && !isLoading}
          onRefresh={() => void refetch()}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <Text style={styles.eyebrow}>ATELIER ARCHIVE</Text>
              <Text style={styles.heading}>Your Orders ({orders.length})</Text>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <ActivityIndicator
                size="large"
                color={colors.inkPrimary}
                style={{ marginTop: 40 }}
              />
            ) : (
              <View style={styles.emptyBox}>
                <Package size={36} color={colors.taupe} />
                <Text style={styles.emptyTitle}>No orders yet</Text>
                <Text style={styles.emptyCopy}>
                  Your confirmed atelier orders will appear here with real-time status tracking.
                </Text>
                <Pressable
                  onPress={() => router.replace("/")}
                  style={styles.primaryBtn}
                >
                  <Text style={styles.primaryBtnText}>Explore Collection</Text>
                </Pressable>
              </View>
            )
          }
          renderItem={({ item }) => {
            const tone = statusTone(item.status);
            return (
              <Pressable
                onPress={() => router.push(`/orders/${item.id}`)}
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  <View>
                    <Text style={styles.orderId}>Order #{item.id}</Text>
                    <Text style={styles.orderDate}>{formatShortDate(item.orderDate)}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: tone.bg }]}>
                    <Text style={[styles.statusText, { color: tone.fg }]}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.thumbsRow}>
                  {item.items.slice(0, 4).map((line, idx) => (
                    <Image
                      key={`${line.productId}-${idx}`}
                      source={{ uri: resolveImageUrl(line.pictureUrl) }}
                      style={styles.thumb}
                    />
                  ))}
                  {item.items.length > 4 ? (
                    <View style={styles.moreThumb}>
                      <Text style={styles.moreThumbText}>+{item.items.length - 4}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cardBottom}>
                  <Text style={styles.delivery}>{item.deliveryMethod}</Text>
                  <View style={styles.totalWrap}>
                    <Text style={styles.total}>{formatUsd(item.total)}</Text>
                    <ChevronRight size={15} color={colors.inkMuted} />
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <FloatingBottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  listContent: { padding: spacing.lg, paddingBottom: 112, gap: 12 },
  headerBlock: { marginBottom: 4 },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.taupe,
  },
  heading: { fontFamily: fonts.editorialSemiBold, fontSize: 26, color: colors.inkPrimary },
  emptyBox: {
    flex: 1,
    padding: spacing.xxxl,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: { fontFamily: fonts.editorialMedium, fontSize: 21, color: colors.inkPrimary },
  emptyCopy: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.white },
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 14,
    gap: 12,
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderId: { fontFamily: fonts.sansBold, fontSize: 14.5, color: colors.inkPrimary },
  orderDate: { fontFamily: fonts.sansRegular, fontSize: 11.5, color: colors.inkMuted },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  statusText: { fontFamily: fonts.sansSemiBold, fontSize: 11 },
  thumbsRow: { flexDirection: "row", gap: 8 },
  thumb: { width: 48, height: 48, borderRadius: radii.sm, backgroundColor: colors.stone },
  moreThumb: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.stone,
    alignItems: "center",
    justifyContent: "center",
  },
  moreThumbText: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.inkSecondary },
  cardBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
    paddingTop: 10,
  },
  delivery: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkSecondary },
  totalWrap: { flexDirection: "row", alignItems: "center", gap: 4 },
  total: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.inkPrimary },
});
