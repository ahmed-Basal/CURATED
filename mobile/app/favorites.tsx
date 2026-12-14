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
import { Heart, Plus, Trash2 } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { formatUsd, resolveImageUrl } from "@/config/env";
import {
  extractApiErrorMessage,
  useGetFavoritesQuery,
  useToggleFavoriteMutation,
  useUpsertBasketItemMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectIsAuthenticated,
  selectIsHydratingSession,
} from "@/store/slices/authSlice";
import { openBagDrawer, showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function FavoritesScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isHydrating = useAppSelector(selectIsHydratingSession);

  const { data: favorites = [], isLoading, refetch, isFetching } = useGetFavoritesQuery(
    undefined,
    { skip: !isAuthenticated }
  );
  const [toggleFav] = useToggleFavoriteMutation();
  const [upsertBasket] = useUpsertBasketItemMutation();

  const handleAdd = async (productId: number) => {
    try {
      await upsertBasket({ productId, quantity: 1, increment: true }).unwrap();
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

  const handleRemove = async (productId: number) => {
    try {
      await toggleFav(productId).unwrap();
      dispatch(showToast({ message: "Removed from wishlist" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not update wishlist."),
          tone: "error",
        })
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader />

      {isHydrating ? (
        <View style={styles.emptyBox}>
          <ActivityIndicator size="large" color={colors.inkPrimary} />
        </View>
      ) : !isAuthenticated ? (
        <View style={styles.emptyBox}>
          <Heart size={36} color={colors.taupe} />
          <Text style={styles.emptyTitle}>Saved Wishlist</Text>
          <Text style={styles.emptyCopy}>
            Sign in to save your favorite atelier pieces and sync them across web and mobile.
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
          data={favorites}
          keyExtractor={(item) => String(item.productId)}
          refreshing={isFetching && !isLoading}
          onRefresh={() => void refetch()}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <Text style={styles.eyebrow}>CURATED SAVES</Text>
              <Text style={styles.heading}>Wishlist ({favorites.length})</Text>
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
                <Heart size={36} color={colors.taupe} />
                <Text style={styles.emptyTitle}>No saved pieces yet</Text>
                <Text style={styles.emptyCopy}>
                  Tap the heart icon on any piece in the collection to curate your personal
                  wishlist.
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
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Pressable
                onPress={() => router.push(`/products/${item.productId}`)}
                style={styles.rowPress}
              >
                <Image
                  source={{ uri: resolveImageUrl(item.pictureUrl) }}
                  style={styles.thumb}
                  resizeMode="cover"
                />
                <View style={styles.meta}>
                  <Text style={styles.cat}>{item.categoryName}</Text>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.price}>{formatUsd(item.newPrice)}</Text>
                </View>
              </Pressable>

              <View style={styles.cardActions}>
                <Pressable
                  disabled={item.stockQuantity <= 0}
                  onPress={() => handleAdd(item.productId)}
                  style={[
                    styles.addBtn,
                    item.stockQuantity <= 0 && { opacity: 0.4 },
                  ]}
                >
                  <Plus size={13} color={colors.white} />
                  <Text style={styles.addBtnText}>
                    {item.stockQuantity <= 0 ? "Sold Out" : "Add to Bag"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => handleRemove(item.productId)}
                  style={styles.removeBtn}
                  accessibilityLabel="Remove favorite"
                >
                  <Trash2 size={15} color={colors.terracotta} />
                </Pressable>
              </View>
            </View>
          )}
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
    lineHeight: 20,
    color: colors.inkSecondary,
    textAlign: "center",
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
    padding: 12,
    gap: 12,
  },
  rowPress: { flexDirection: "row", gap: 12, alignItems: "center" },
  thumb: { width: 72, height: 72, borderRadius: radii.md, backgroundColor: colors.stone },
  meta: { flex: 1, gap: 3 },
  cat: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.inkMuted },
  name: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.inkPrimary },
  price: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.inkPrimary },
  cardActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  addBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingVertical: 10,
  },
  addBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 12.5, color: colors.white },
  removeBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.terracottaBg,
    alignItems: "center",
    justifyContent: "center",
  },
});
