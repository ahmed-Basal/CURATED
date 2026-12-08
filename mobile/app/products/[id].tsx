import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Heart, Minus, Plus, Send, ShoppingBag, Tag, Trash2 } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { formatShortDate, formatUsd, resolveImageUrl } from "@/config/env";
import { triggerNativeHaptic } from "@/services/nativeBridge";
import {
  extractApiErrorMessage,
  useAddCommentMutation,
  useDeleteCommentMutation,
  useGetFavoritesQuery,
  useGetProductByIdQuery,
  useGetProductCommentsQuery,
  useToggleFavoriteMutation,
  useUpsertBasketItemMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsAuthenticated,
} from "@/store/slices/authSlice";
import { openBagDrawer, showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function ProductDetailScreen() {
  const { width: screenWidth } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const productId = Number(id);
  const router = useRouter();
  const dispatch = useAppDispatch();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const currentUser = useAppSelector(selectCurrentUser);
  const isAdmin = useAppSelector(selectIsAdmin);

  const { data: product, isLoading, isError } = useGetProductByIdQuery(productId, {
    skip: !Number.isFinite(productId),
  });
  const { data: comments = [] } = useGetProductCommentsQuery(productId, {
    skip: !Number.isFinite(productId),
  });
  const { data: favorites = [] } = useGetFavoritesQuery(undefined, {
    skip: !isAuthenticated,
  });

  const [toggleFavorite] = useToggleFavoriteMutation();
  const [upsertBasket, { isLoading: isAdding }] = useUpsertBasketItemMutation();
  const [addComment, { isLoading: isCommenting }] = useAddCommentMutation();
  const [deleteComment] = useDeleteCommentMutation();

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [commentText, setCommentText] = useState("");
  const [replyParentId, setReplyParentId] = useState<number | null>(null);

  useEffect(() => {
    if (!product) return;
    setSelectedColor(product.colors[0] ?? null);
    setSelectedSize(product.sizes[0] ?? null);
  }, [product]);

  const isFavorited = useMemo(
    () => favorites.some((f) => f.productId === productId),
    [favorites, productId]
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title="Atelier Piece" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.inkPrimary} />
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !product) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title="Not Found" />
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Piece not found</Text>
          <Pressable onPress={() => router.back()} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Return to Collection</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const photos =
    product.photos.length > 0
      ? product.photos.map(resolveImageUrl)
      : [resolveImageUrl(null)];
  const isOutOfStock = product.stockQuantity <= 0;

  const handleAddToBag = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      await upsertBasket({
        productId: product.id,
        color: selectedColor,
        size: selectedSize,
        quantity,
      }).unwrap();
      void triggerNativeHaptic("medium");
      dispatch(openBagDrawer());
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not add to bag."),
          tone: "error",
        })
      );
    }
  };

  const handleToggleFav = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    try {
      const res = await toggleFavorite(product.id).unwrap();
      dispatch(
        showToast({
          message: res.isFavorited ? "Saved to wishlist" : "Removed from wishlist",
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

  const handlePostComment = async () => {
    if (!isAuthenticated) {
      router.push("/auth/login");
      return;
    }
    const content = commentText.trim();
    if (!content) return;
    try {
      await addComment({
        productId: product.id,
        content,
        parentCommentId: replyParentId,
      }).unwrap();
      setCommentText("");
      setReplyParentId(null);
      dispatch(showToast({ message: "Review posted", tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not post review."),
          tone: "error",
        })
      );
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    try {
      await deleteComment({ commentId, productId: product.id }).unwrap();
      dispatch(showToast({ message: "Comment removed" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not delete comment."),
          tone: "error",
        })
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title={product.brand || "CURATED"} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.galleryWrap}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, screenWidth));
              setActivePhotoIndex(idx);
            }}
          >
            {photos.map((uri, i) => (
              <Image
                key={`${uri}-${i}`}
                source={{ uri }}
                style={{ width: screenWidth, height: 340 }}
                resizeMode="cover"
              />
            ))}
          </ScrollView>

          {photos.length > 1 ? (
            <View style={styles.dotsRow}>
              {photos.map((_, idx) => (
                <View
                  key={idx}
                  style={[styles.dot, idx === activePhotoIndex && styles.dotActive]}
                />
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <View style={styles.metaTop}>
            <Text style={styles.kicker}>
              {(product.brand || "CURATED").toUpperCase()} ·{" "}
              {product.categoryName.toUpperCase()}
            </Text>
            <View
              style={[
                styles.stockPill,
                isOutOfStock
                  ? styles.stockOut
                  : product.stockQuantity <= 5
                    ? styles.stockLow
                    : styles.stockOk,
              ]}
            >
              <Text
                style={[
                  styles.stockPillText,
                  isOutOfStock
                    ? { color: colors.white }
                    : product.stockQuantity <= 5
                      ? { color: colors.terracotta }
                      : { color: colors.sage },
                ]}
              >
                {isOutOfStock
                  ? "Sold Out"
                  : product.stockQuantity <= 5
                    ? `Only ${product.stockQuantity} left`
                    : `${product.stockQuantity} in stock`}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{product.name}</Text>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatUsd(product.newPrice)}</Text>
            {product.oldPrice > product.newPrice ? (
              <Text style={styles.oldPrice}>{formatUsd(product.oldPrice)}</Text>
            ) : null}
          </View>

          {product.couponCode && product.couponDiscountPercent > 0 ? (
            <View style={styles.couponCallout}>
              <Tag size={14} color={colors.hero} />
              <Text style={styles.couponCalloutText}>
                Use code <Text style={styles.bold}>{product.couponCode}</Text> at checkout
                for <Text style={styles.bold}>{product.couponDiscountPercent}% off</Text>
              </Text>
            </View>
          ) : null}

          {product.colors.length > 0 ? (
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>
                COLOR {selectedColor ? `· ${selectedColor}` : ""}
              </Text>
              <View style={styles.optionRow}>
                {product.colors.map((hex) => {
                  const active = selectedColor === hex;
                  return (
                    <Pressable
                      key={hex}
                      onPress={() => setSelectedColor(hex)}
                      style={[
                        styles.colorRing,
                        active && styles.colorRingActive,
                      ]}
                    >
                      <View style={[styles.colorFill, { backgroundColor: hex }]} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {product.sizes.length > 0 ? (
            <View style={styles.selectorGroup}>
              <Text style={styles.selectorLabel}>SIZE</Text>
              <View style={styles.optionRow}>
                {product.sizes.map((size) => {
                  const active = selectedSize === size;
                  return (
                    <Pressable
                      key={size}
                      onPress={() => setSelectedSize(size)}
                      style={[styles.sizePill, active && styles.sizePillActive]}
                    >
                      <Text
                        style={[
                          styles.sizePillText,
                          active && styles.sizePillTextActive,
                        ]}
                      >
                        {size}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.ctaRow}>
            <View style={styles.qtyBox}>
              <Pressable
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                style={styles.qtyBtn}
              >
                <Minus size={14} color={colors.inkPrimary} />
              </Pressable>
              <Text style={styles.qtyValue}>{quantity}</Text>
              <Pressable
                onPress={() =>
                  setQuantity((q) => Math.min(Math.max(1, product.stockQuantity), q + 1))
                }
                style={styles.qtyBtn}
              >
                <Plus size={14} color={colors.inkPrimary} />
              </Pressable>
            </View>

            <Pressable
              onPress={handleAddToBag}
              disabled={isOutOfStock || isAdding}
              style={[
                styles.addBagBtn,
                (isOutOfStock || isAdding) && { opacity: 0.45 },
              ]}
            >
              {isAdding ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <>
                  <ShoppingBag size={16} color={colors.white} />
                  <Text style={styles.addBagText}>
                    {isOutOfStock ? "Sold Out" : "Add to Bag"}
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable onPress={handleToggleFav} style={styles.favCircle}>
              <Heart
                size={18}
                color={colors.inkPrimary}
                fill={isFavorited ? colors.inkPrimary : "transparent"}
              />
            </Pressable>
          </View>

          <View style={styles.specCard}>
            <Text style={styles.specHeading}>Craft &amp; Provenance</Text>
            <Text style={styles.description}>{product.description}</Text>
            {product.material ? (
              <View style={styles.specRow}>
                <Text style={styles.specKey}>Material</Text>
                <Text style={styles.specVal}>{product.material}</Text>
              </View>
            ) : null}
            <View style={styles.specRow}>
              <Text style={styles.specKey}>Category</Text>
              <Text style={styles.specVal}>{product.categoryName}</Text>
            </View>
          </View>

          <View style={styles.reviewsSection}>
            <Text style={styles.reviewsHeading}>
              Client Reviews ({comments.length})
            </Text>

            {replyParentId ? (
              <View style={styles.replyBanner}>
                <Text style={styles.replyBannerText}>
                  Replying to comment #{replyParentId}
                </Text>
                <Pressable onPress={() => setReplyParentId(null)}>
                  <Text style={styles.cancelReply}>Cancel</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.commentForm}>
              <TextInput
                value={commentText}
                onChangeText={setCommentText}
                placeholder={
                  isAuthenticated
                    ? "Share your impression of fit, drape, or craft..."
                    : "Sign in to leave a review"
                }
                placeholderTextColor={colors.inkMuted}
                style={styles.commentInput}
                multiline
                textAlignVertical="top"
              />
              <Pressable
                onPress={handlePostComment}
                disabled={isCommenting || !commentText.trim()}
                style={styles.sendCommentBtn}
              >
                <Send size={15} color={colors.white} />
              </Pressable>
            </View>

            {comments.length === 0 ? (
              <Text style={styles.noReviews}>
                Be the first to review this piece.
              </Text>
            ) : (
              comments.map((c) => {
                const canDelete = isAdmin || currentUser?.id === c.userId;
                return (
                  <View key={c.id} style={styles.commentCard}>
                    <View style={styles.commentHead}>
                      <Text style={styles.commentAuthor}>{c.userDisplayName}</Text>
                      <Text style={styles.commentDate}>
                        {formatShortDate(c.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.commentBody}>{c.content}</Text>
                    <View style={styles.commentActions}>
                      {isAuthenticated ? (
                        <Pressable onPress={() => setReplyParentId(c.id)}>
                          <Text style={styles.replyAction}>Reply</Text>
                        </Pressable>
                      ) : null}
                      {canDelete ? (
                        <Pressable
                          onPress={() => handleDeleteComment(c.id)}
                          style={styles.deleteAction}
                        >
                          <Trash2 size={12} color={colors.terracotta} />
                          <Text style={styles.deleteActionText}>Delete</Text>
                        </Pressable>
                      ) : null}
                    </View>

                    {c.replies.map((r) => (
                      <View key={r.id} style={styles.replyCard}>
                        <View style={styles.commentHead}>
                          <Text style={styles.commentAuthor}>{r.userDisplayName}</Text>
                          <Text style={styles.commentDate}>
                            {formatShortDate(r.createdAt)}
                          </Text>
                        </View>
                        <Text style={styles.commentBody}>{r.content}</Text>
                      </View>
                    ))}
                  </View>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  errorTitle: { fontFamily: fonts.editorialMedium, fontSize: 20, color: colors.inkPrimary },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.white },
  scrollContent: { paddingBottom: 48 },
  galleryWrap: { backgroundColor: colors.stone, position: "relative" },
  dotsRow: {
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: "rgba(255,255,255,0.5)",
  },
  dotActive: {
    width: 18,
    backgroundColor: colors.white,
  },
  body: { padding: spacing.xl, gap: 16 },
  metaTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  kicker: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: colors.inkMuted,
    flex: 1,
  },
  stockPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  stockOk: { backgroundColor: colors.sageBg },
  stockLow: { backgroundColor: colors.terracottaBg },
  stockOut: { backgroundColor: colors.inkPrimary },
  stockPillText: { fontFamily: fonts.sansSemiBold, fontSize: 10.5 },
  title: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 28,
    lineHeight: 33,
    color: colors.inkPrimary,
  },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  price: { fontFamily: fonts.sansBold, fontSize: 22, color: colors.inkPrimary },
  oldPrice: {
    fontFamily: fonts.sansRegular,
    fontSize: 15,
    color: colors.inkMuted,
    textDecorationLine: "line-through",
  },
  couponCallout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.stone,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  couponCalloutText: {
    fontFamily: fonts.sansRegular,
    fontSize: 12.5,
    color: colors.inkPrimary,
    flex: 1,
  },
  bold: { fontFamily: fonts.sansBold },
  selectorGroup: { gap: 8 },
  selectorLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.inkSecondary,
  },
  optionRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  colorRing: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.borderHairline,
    alignItems: "center",
    justifyContent: "center",
  },
  colorRingActive: { borderColor: colors.inkPrimary, borderWidth: 2 },
  colorFill: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.12)",
  },
  sizePill: {
    minWidth: 46,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    backgroundColor: colors.surface,
    alignItems: "center",
  },
  sizePillActive: {
    backgroundColor: colors.inkPrimary,
    borderColor: colors.inkPrimary,
  },
  sizePillText: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.inkPrimary },
  sizePillTextActive: { color: colors.white },
  ctaRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  qtyBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.pill,
    padding: 4,
    gap: 8,
  },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.stone,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyValue: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 14,
    minWidth: 20,
    textAlign: "center",
    color: colors.inkPrimary,
  },
  addBagBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.inkPrimary,
    height: 46,
    borderRadius: radii.pill,
  },
  addBagText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.white },
  favCircle: {
    width: 46,
    height: 46,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  specCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  specHeading: { fontFamily: fonts.editorialSemiBold, fontSize: 18, color: colors.inkPrimary },
  description: {
    fontFamily: fonts.sansRegular,
    fontSize: 13.5,
    lineHeight: 21,
    color: colors.inkSecondary,
  },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderHairline,
  },
  specKey: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.inkMuted },
  specVal: { fontFamily: fonts.sansSemiBold, fontSize: 12.5, color: colors.inkPrimary },
  reviewsSection: { gap: 12, marginTop: 8 },
  reviewsHeading: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 20,
    color: colors.inkPrimary,
  },
  replyBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.stone,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  replyBannerText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.inkPrimary },
  cancelReply: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.terracotta },
  commentForm: { flexDirection: "row", gap: 8, alignItems: "flex-end" },
  commentInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkPrimary,
  },
  sendCommentBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.inkPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  noReviews: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkMuted,
    paddingVertical: 8,
  },
  commentCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 12,
    gap: 6,
  },
  commentHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  commentAuthor: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  commentDate: { fontFamily: fonts.sansRegular, fontSize: 11, color: colors.inkMuted },
  commentBody: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkSecondary,
  },
  commentActions: { flexDirection: "row", gap: 14, marginTop: 2 },
  replyAction: { fontFamily: fonts.sansSemiBold, fontSize: 11.5, color: colors.inkPrimary },
  deleteAction: { flexDirection: "row", alignItems: "center", gap: 4 },
  deleteActionText: { fontFamily: fonts.sansSemiBold, fontSize: 11.5, color: colors.terracotta },
  replyCard: {
    marginTop: 8,
    marginLeft: 12,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: colors.taupe,
    gap: 4,
  },
});
