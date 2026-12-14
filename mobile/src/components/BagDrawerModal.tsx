import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react-native";
import { formatUsd, resolveImageUrl } from "@/config/env";
import {
  extractApiErrorMessage,
  useClearBasketMutation,
  useUpsertBasketItemMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  computeNextBagQuantity,
  selectBasketItemCount,
  selectBasketItems,
  selectBasketSubtotal,
} from "@/store/slices/basketSlice";
import { closeBagDrawer, selectIsBagDrawerOpen, showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";
import type { BasketItem } from "@/types/api";

export function BagDrawerModal() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const visible = useAppSelector(selectIsBagDrawerOpen);
  const items = useAppSelector(selectBasketItems);
  const itemCount = useAppSelector(selectBasketItemCount);
  const subtotal = useAppSelector(selectBasketSubtotal);

  const [upsertItem, { isLoading: isUpdating }] = useUpsertBasketItemMutation();
  const [clearBasket, { isLoading: isClearing }] = useClearBasketMutation();

  const handleAdjust = async (item: BasketItem, delta: number) => {
    const nextQuantity = computeNextBagQuantity(item.quantity, delta);
    try {
      await upsertItem({
        productId: item.productId,
        color: item.color ?? null,
        size: item.size ?? null,
        quantity: nextQuantity,
      }).unwrap();
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not update quantity."),
          tone: "error",
        })
      );
    }
  };

  const handleClear = async () => {
    try {
      await clearBasket().unwrap();
      dispatch(showToast({ message: "Shopping bag cleared", tone: "neutral" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not clear bag."),
          tone: "error",
        })
      );
    }
  };

  const handleCheckout = () => {
    dispatch(closeBagDrawer());
    router.push("/checkout");
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        dispatch(closeBagDrawer());
      }}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={() => dispatch(closeBagDrawer())} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Your Bag</Text>
              <Text style={styles.subtitle}>
                {itemCount} {itemCount === 1 ? "piece" : "pieces"} · Redis synced (3-day TTL)
              </Text>
            </View>
            <Pressable
              onPress={() => dispatch(closeBagDrawer())}
              style={styles.closeBtn}
              hitSlop={8}
            >
              <X size={18} color={colors.inkPrimary} />
            </Pressable>
          </View>

          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <ShoppingBag size={36} color={colors.taupe} />
              <Text style={styles.emptyTitle}>Your bag is empty</Text>
              <Text style={styles.emptyCopy}>
                Explore the collection to add tailored pieces to your Redis-backed shopping bag.
              </Text>
              <Pressable
                onPress={() => dispatch(closeBagDrawer())}
                style={styles.continueBtn}
              >
                <Text style={styles.continueBtnText}>Continue Browsing</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <FlatList
                data={items}
                keyExtractor={(item, idx) =>
                  `${item.productId}-${item.color ?? ""}-${item.size ?? ""}-${idx}`
                }
                contentContainerStyle={styles.listContent}
                renderItem={({ item }) => (
                  <View style={styles.row}>
                    <Image
                      source={{ uri: resolveImageUrl(item.pictureUrl) }}
                      style={styles.thumb}
                      resizeMode="cover"
                    />
                    <View style={styles.rowInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={styles.variantRow}>
                        {item.color ? (
                          <View style={styles.variantPill}>
                            <View
                              style={[styles.colorDot, { backgroundColor: item.color }]}
                            />
                            <Text style={styles.variantText}>{item.color}</Text>
                          </View>
                        ) : null}
                        {item.size ? (
                          <View style={styles.variantPill}>
                            <Text style={styles.variantText}>{item.size}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.itemPrice}>
                        {formatUsd(item.price * item.quantity)}
                      </Text>
                    </View>

                    <View style={styles.qtyControls}>
                      <Pressable
                        onPress={() => handleAdjust(item, -1)}
                        disabled={isUpdating}
                        style={styles.qtyBtn}
                      >
                        <Minus size={13} color={colors.inkPrimary} />
                      </Pressable>
                      <Text style={styles.qtyText}>{item.quantity}</Text>
                      <Pressable
                        onPress={() => handleAdjust(item, 1)}
                        disabled={isUpdating}
                        style={styles.qtyBtn}
                      >
                        <Plus size={13} color={colors.inkPrimary} />
                      </Pressable>
                    </View>
                  </View>
                )}
              />

              <View style={styles.footer}>
                <View style={styles.subtotalRow}>
                  <Text style={styles.subtotalLabel}>Subtotal</Text>
                  <Text style={styles.subtotalValue}>{formatUsd(subtotal)}</Text>
                </View>

                <Pressable onPress={handleCheckout} style={styles.checkoutBtn}>
                  <Text style={styles.checkoutBtnText}>Proceed to Checkout</Text>
                </Pressable>

                <Pressable
                  onPress={handleClear}
                  disabled={isClearing}
                  style={styles.clearBtn}
                >
                  {isClearing ? (
                    <ActivityIndicator size="small" color={colors.terracotta} />
                  ) : (
                    <>
                      <Trash2 size={14} color={colors.terracotta} />
                      <Text style={styles.clearBtnText}>Clear Bag</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "82%",
    paddingBottom: 24,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
  },
  title: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 22,
    color: colors.inkPrimary,
  },
  subtitle: {
    fontFamily: fonts.sansRegular,
    fontSize: 11.5,
    color: colors.inkMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.stone,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    padding: spacing.xxxl,
    alignItems: "center",
  },
  emptyTitle: {
    fontFamily: fonts.editorialMedium,
    fontSize: 20,
    color: colors.inkPrimary,
    marginTop: spacing.md,
  },
  emptyCopy: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkSecondary,
    textAlign: "center",
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  continueBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  continueBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.white,
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: radii.sm,
    backgroundColor: colors.stone,
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.inkPrimary,
  },
  variantRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  variantPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.15)",
  },
  variantText: {
    fontFamily: fonts.sansMedium,
    fontSize: 10,
    color: colors.inkSecondary,
  },
  itemPrice: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.inkPrimary,
    marginTop: 5,
  },
  qtyControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 3,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.stone,
  },
  qtyText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    minWidth: 18,
    textAlign: "center",
    color: colors.inkPrimary,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    gap: 10,
  },
  subtotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subtotalLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
    color: colors.inkSecondary,
  },
  subtotalValue: {
    fontFamily: fonts.sansBold,
    fontSize: 18,
    color: colors.inkPrimary,
  },
  checkoutBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingVertical: 14,
    alignItems: "center",
  },
  checkoutBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13.5,
    color: colors.white,
    letterSpacing: 0.4,
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
  },
  clearBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.terracotta,
  },
});
