import React from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Heart, Plus } from "lucide-react-native";
import { formatUsd, resolveImageUrl } from "@/config/env";
import { triggerNativeHaptic } from "@/services/nativeBridge";
import {
  extractApiErrorMessage,
  useToggleFavoriteMutation,
  useUpsertBasketItemMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectIsAuthenticated } from "@/store/slices/authSlice";
import { openBagDrawer, showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, shadows } from "@/theme/tokens";
import type { ProductItem } from "@/types/api";

interface ProductCardProps {
  product: ProductItem;
  isFavorited: boolean;
}

function ProductCardComponent({ product, isFavorited }: ProductCardProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [toggleFav, { isLoading: isTogglingFav }] = useToggleFavoriteMutation();
  const [upsertBasket, { isLoading: isAdding }] = useUpsertBasketItemMutation();

  const isOutOfStock = product.stockQuantity <= 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;
  const imageUri = resolveImageUrl(product.photos[0]);

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      const res = await toggleFav(product.id).unwrap();
      void triggerNativeHaptic("light");
      dispatch(
        showToast({
          message: res.isFavorited ? "Saved to wishlist" : "Removed from wishlist",
          tone: "neutral",
        })
      );
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not update wishlist."),
          tone: "error",
        })
      );
    }
  };

  const handleQuickAdd = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      await upsertBasket({
        productId: product.id,
        color: product.colors[0] ?? null,
        size: product.sizes[0] ?? null,
        quantity: 1,
        increment: true,
      }).unwrap();
      void triggerNativeHaptic("medium");
      dispatch(openBagDrawer());
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not add item to bag."),
          tone: "error",
        })
      );
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.category} numberOfLines={1}>
          {product.categoryName}
        </Text>
        <Pressable
          onPress={handleToggleFavorite}
          disabled={isTogglingFav}
          style={styles.heartBtn}
          hitSlop={6}
          accessibilityLabel={isFavorited ? "Remove from favorites" : "Add to favorites"}
        >
          <Heart
            size={15}
            color={isFavorited ? colors.inkPrimary : colors.inkSecondary}
            fill={isFavorited ? colors.inkPrimary : "transparent"}
          />
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push(`/products/${product.id}`)}
        style={styles.imageWrap}
      >
        <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />

        {product.couponCode && product.couponDiscountPercent > 0 ? (
          <View style={styles.couponBadge}>
            <Text style={styles.couponBadgeText}>
              {product.couponCode} · {product.couponDiscountPercent}% OFF
            </Text>
          </View>
        ) : null}

        {isLowStock ? (
          <View style={styles.lowStockBadge}>
            <Text style={styles.lowStockText}>Only {product.stockQuantity} left</Text>
          </View>
        ) : null}

        {isOutOfStock ? (
          <View style={styles.soldOutBadge}>
            <Text style={styles.soldOutText}>Sold Out</Text>
          </View>
        ) : null}
      </Pressable>

      <View style={styles.bottomRow}>
        <Pressable
          onPress={() => router.push(`/products/${product.id}`)}
          style={styles.metaCol}
        >
          <Text style={styles.name} numberOfLines={1}>
            {product.name}
          </Text>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatUsd(product.newPrice)}</Text>
            {product.oldPrice > product.newPrice ? (
              <Text style={styles.oldPrice}>{formatUsd(product.oldPrice)}</Text>
            ) : null}
          </View>

          {product.colors.length > 0 ? (
            <View style={styles.swatchRow}>
              {product.colors.slice(0, 4).map((hex) => (
                <View key={hex} style={[styles.swatch, { backgroundColor: hex }]} />
              ))}
            </View>
          ) : null}
        </Pressable>

        <Pressable
          onPress={handleQuickAdd}
          disabled={isOutOfStock || isAdding}
          style={[styles.addBtn, (isOutOfStock || isAdding) && styles.addBtnDisabled]}
        >
          {isAdding ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <>
              <Plus size={12} color={colors.white} />
              <Text style={styles.addBtnText}>Add</Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export const ProductCard = React.memo(ProductCardComponent);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 12,
    justifyContent: "space-between",
    ...shadows.card,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  category: {
    fontFamily: fonts.sansMedium,
    fontSize: 10.5,
    color: colors.inkSecondary,
    flex: 1,
  },
  heartBtn: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.stone,
    overflow: "hidden",
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  couponBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  couponBadgeText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 9,
    letterSpacing: 0.4,
    color: colors.white,
  },
  lowStockBadge: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lowStockText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 9.5,
    color: colors.terracotta,
  },
  soldOutBadge: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: "rgba(26,28,30,0.9)",
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  soldOutText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 9.5,
    color: colors.white,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 12,
  },
  metaCol: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    color: colors.inkPrimary,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 3,
  },
  price: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: colors.inkPrimary,
  },
  oldPrice: {
    fontFamily: fonts.sansRegular,
    fontSize: 11,
    color: colors.inkMuted,
    textDecorationLine: "line-through",
  },
  swatchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.18)",
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 11,
    height: 30,
    borderRadius: radii.pill,
  },
  addBtnDisabled: {
    opacity: 0.4,
  },
  addBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 11,
    color: colors.white,
  },
});
