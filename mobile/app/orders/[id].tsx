import React from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { formatShortDate, formatUsd, resolveImageUrl } from "@/config/env";
import { useGetOrderByIdQuery } from "@/store/api/curatedApi";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const { data: order, isLoading } = useGetOrderByIdQuery(orderId, {
    skip: !Number.isFinite(orderId),
  });

  if (isLoading || !order) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title={`Order #${id}`} />
        <View style={styles.center}>
          {isLoading ? (
            <ActivityIndicator size="large" color={colors.inkPrimary} />
          ) : (
            <Text style={styles.notFound}>Order not found</Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title={`Order #${order.id}`} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <Text style={styles.eyebrow}>ORDER RECEIPT</Text>
          <Text style={styles.orderTitle}>Order #{order.id}</Text>
          <Text style={styles.meta}>
            Placed {formatShortDate(order.orderDate)} · Status: {order.status}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items ({order.items.length})</Text>
          {order.items.map((item, idx) => (
            <View key={`${item.productId}-${idx}`} style={styles.itemRow}>
              <Image
                source={{ uri: resolveImageUrl(item.pictureUrl) }}
                style={styles.thumb}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{item.productName}</Text>
                <Text style={styles.itemMeta}>
                  Qty {item.quantity}
                  {item.color ? ` · ${item.color}` : ""}
                  {item.size ? ` · ${item.size}` : ""}
                </Text>
              </View>
              <Text style={styles.itemPrice}>
                {formatUsd(item.price * item.quantity)}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Shipping &amp; Delivery</Text>
          <Text style={styles.addrLine}>
            {order.shippingAddress.firstName} {order.shippingAddress.lastName}
          </Text>
          <Text style={styles.addrLine}>{order.shippingAddress.street}</Text>
          <Text style={styles.addrLine}>
            {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
            {order.shippingAddress.zipCode}
          </Text>
          <Text style={styles.deliveryTag}>Method: {order.deliveryMethod}</Text>
        </View>

        <View style={styles.summary}>
          <View style={styles.line}>
            <Text style={styles.key}>Subtotal</Text>
            <Text style={styles.val}>{formatUsd(order.subtotal)}</Text>
          </View>
          <View style={styles.line}>
            <Text style={styles.key}>Shipping</Text>
            <Text style={styles.val}>{formatUsd(order.shippingPrice)}</Text>
          </View>
          <View style={[styles.line, styles.totalLine]}>
            <Text style={styles.totalKey}>Total</Text>
            <Text style={styles.totalVal}>{formatUsd(order.total)}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  notFound: { fontFamily: fonts.editorialMedium, fontSize: 18, color: colors.inkPrimary },
  content: { padding: spacing.lg, gap: 16, paddingBottom: 40 },
  banner: {
    backgroundColor: colors.hero,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: 4,
  },
  eyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.heroEyebrow,
  },
  orderTitle: { fontFamily: fonts.editorialSemiBold, fontSize: 28, color: colors.white },
  meta: { fontFamily: fonts.sansRegular, fontSize: 12.5, color: colors.heroCopy },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  cardTitle: { fontFamily: fonts.editorialSemiBold, fontSize: 18, color: colors.inkPrimary },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: { width: 52, height: 52, borderRadius: radii.sm, backgroundColor: colors.stone },
  itemName: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.inkPrimary },
  itemMeta: { fontFamily: fonts.sansRegular, fontSize: 11.5, color: colors.inkMuted },
  itemPrice: { fontFamily: fonts.sansBold, fontSize: 13.5, color: colors.inkPrimary },
  addrLine: { fontFamily: fonts.sansRegular, fontSize: 13.5, color: colors.inkSecondary },
  deliveryTag: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.inkPrimary,
    marginTop: 4,
  },
  summary: {
    backgroundColor: colors.stone,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
  },
  line: { flexDirection: "row", justifyContent: "space-between" },
  key: { fontFamily: fonts.sansRegular, fontSize: 13, color: colors.inkSecondary },
  val: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  totalLine: {
    borderTopWidth: 1,
    borderTopColor: colors.borderHover,
    paddingTop: 10,
    marginTop: 4,
  },
  totalKey: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.inkPrimary },
  totalVal: { fontFamily: fonts.sansBold, fontSize: 19, color: colors.inkPrimary },
});
