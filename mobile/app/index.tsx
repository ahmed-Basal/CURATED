import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { EditorialHero } from "@/components/EditorialHero";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { ProductCard } from "@/components/ProductCard";
import {
  extractApiErrorMessage,
  useGetCategoriesQuery,
  useGetFavoritesQuery,
  useGetProductsQuery,
  useSubscribeNewsletterMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectIsAuthenticated } from "@/store/slices/authSlice";
import {
  resetFilters,
  selectFilters,
  setCategoryId,
  setPageNumber,
  setSearch,
  setSort,
  showToast,
  toggleInStockOnly,
  type SortOption,
} from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: "Featured", value: "" },
  { label: "Price ↑", value: "priceAsc" },
  { label: "Price ↓", value: "priceDesc" },
  { label: "A–Z", value: "nameAsc" },
];

export default function StorefrontScreen() {
  const dispatch = useAppDispatch();
  const listRef = useRef<FlatList>(null);
  const filters = useAppSelector(selectFilters);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribeNewsletter, { isLoading: isSubscribing }] =
    useSubscribeNewsletterMutation();

  const { data: categories = [] } = useGetCategoriesQuery();
  const {
    data: paged,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetProductsQuery({
    search: filters.search.trim() || undefined,
    categoryId: filters.categoryId ?? undefined,
    inStockOnly: filters.inStockOnly || undefined,
    sort: filters.sort || undefined,
    pageNumber: filters.pageNumber,
    pageSize: 8,
  });

  const { data: favorites = [] } = useGetFavoritesQuery(undefined, {
    skip: !isAuthenticated,
  });

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.productId)),
    [favorites]
  );

  const keyExtractor = useCallback((item: { id: number }) => String(item.id), []);
  const renderProduct = useCallback(
    ({ item }: { item: (typeof products)[number] }) => (
      <ProductCard product={item} isFavorited={favoriteIds.has(item.id)} />
    ),
    [favoriteIds]
  );

  const products = paged?.data ?? [];
  const totalCount = paged?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / (paged?.pageSize ?? 8)));

  const hasActiveFilters = Boolean(
    filters.search || filters.categoryId || filters.inStockOnly || filters.sort
  );

  const handleSubscribe = async () => {
    const email = newsletterEmail.trim();
    if (!email) return;
    try {
      await subscribeNewsletter({ email }).unwrap();
      setNewsletterEmail("");
      dispatch(showToast({ message: "Subscribed to the Atelier Journal", tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not subscribe."),
          tone: "error",
        })
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader />

      <FlatList
        ref={listRef}
        data={products}
        keyExtractor={keyExtractor}
        numColumns={2}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={colors.inkPrimary}
          />
        }
        ListHeaderComponent={
          <View>
            <EditorialHero
              onExplore={() => {
                listRef.current?.scrollToOffset({ offset: 430, animated: true });
              }}
            />

            <View style={styles.catalogHeader}>
              <View style={styles.sectionTitleRow}>
                <View>
                  <Text style={styles.sectionEyebrow}>THE COLLECTION</Text>
                  <Text style={styles.sectionTitle}>Atelier Pieces</Text>
                </View>
                <Text style={styles.countText}>{totalCount} items</Text>
              </View>

              <View style={styles.searchBar}>
                <Search size={16} color={colors.inkMuted} />
                <TextInput
                  value={filters.search}
                  onChangeText={(text) => dispatch(setSearch(text))}
                  placeholder="Search coats, suede, cashmere..."
                  placeholderTextColor={colors.inkMuted}
                  style={styles.searchInput}
                  returnKeyType="search"
                />
                {hasActiveFilters ? (
                  <Pressable
                    onPress={() => dispatch(resetFilters())}
                    hitSlop={8}
                    accessibilityLabel="Reset filters"
                  >
                    <RotateCcw size={15} color={colors.inkSecondary} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillsRow}
              >
                <Pressable
                  onPress={() => dispatch(setCategoryId(null))}
                  style={[
                    styles.filterPill,
                    filters.categoryId === null && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      filters.categoryId === null && styles.filterPillTextActive,
                    ]}
                  >
                    All
                  </Text>
                </Pressable>
                {categories.map((cat) => {
                  const active = filters.categoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => dispatch(setCategoryId(active ? null : cat.id))}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          active && styles.filterPillTextActive,
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sortRow}
              >
                <View style={styles.sortLead}>
                  <SlidersHorizontal size={13} color={colors.inkMuted} />
                  <Text style={styles.sortLeadText}>Sort</Text>
                </View>

                {SORT_OPTIONS.map((opt) => {
                  const active = filters.sort === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => dispatch(setSort(opt.value))}
                      style={[styles.sortPill, active && styles.sortPillActive]}
                    >
                      <Text
                        style={[styles.sortPillText, active && styles.sortPillTextActive]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}

                <Pressable
                  onPress={() => dispatch(toggleInStockOnly())}
                  style={[
                    styles.sortPill,
                    filters.inStockOnly && styles.sortPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.sortPillText,
                      filters.inStockOnly && styles.sortPillTextActive,
                    ]}
                  >
                    In Stock
                  </Text>
                </Pressable>
              </ScrollView>
            </View>
          </View>
        }
        renderItem={renderProduct}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.inkPrimary} />
              <Text style={styles.loadingHint}>
                Loading collection from Azure API…
              </Text>
            </View>
          ) : isError ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>Could not reach CURATED API</Text>
              <Text style={styles.loadingHint}>
                Azure Free Tier may be waking from AutoPause (~20s).
              </Text>
              <Pressable onPress={() => void refetch()} style={styles.resetBtn}>
                <Text style={styles.resetBtnText}>Tap to Retry</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.centerBox}>
              <Text style={styles.emptyTitle}>No pieces match your filter</Text>
              <Pressable
                onPress={() => dispatch(resetFilters())}
                style={styles.resetBtn}
              >
                <Text style={styles.resetBtnText}>Reset Filters</Text>
              </Pressable>
            </View>
          )
        }
        ListFooterComponent={
          <View style={styles.footerWrap}>
            {totalPages > 1 ? (
              <View style={styles.pagination}>
                <Pressable
                  disabled={filters.pageNumber <= 1}
                  onPress={() => dispatch(setPageNumber(filters.pageNumber - 1))}
                  style={[
                    styles.pageBtn,
                    filters.pageNumber <= 1 && styles.pageBtnDisabled,
                  ]}
                >
                  <Text style={styles.pageBtnText}>Previous</Text>
                </Pressable>

                <Text style={styles.pageIndicator}>
                  Page {filters.pageNumber} of {totalPages}
                </Text>

                <Pressable
                  disabled={filters.pageNumber >= totalPages}
                  onPress={() => dispatch(setPageNumber(filters.pageNumber + 1))}
                  style={[
                    styles.pageBtn,
                    filters.pageNumber >= totalPages && styles.pageBtnDisabled,
                  ]}
                >
                  <Text style={styles.pageBtnText}>Next</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.newsletterCard}>
              <Text style={styles.newsEyebrow}>THE ATELIER JOURNAL</Text>
              <Text style={styles.newsTitle}>Private Previews &amp; Seasonal Drops</Text>
              <View style={styles.newsRow}>
                <TextInput
                  value={newsletterEmail}
                  onChangeText={setNewsletterEmail}
                  placeholder="your@email.com"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  style={styles.newsInput}
                />
                <Pressable
                  onPress={handleSubscribe}
                  disabled={isSubscribing}
                  style={styles.newsBtn}
                >
                  <Text style={styles.newsBtnText}>
                    {isSubscribing ? "..." : "Join"}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        }
      />

      <FloatingBottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  listContent: {
    paddingBottom: 112,
  },
  gridRow: {
    paddingHorizontal: spacing.lg,
    gap: 12,
    marginBottom: 12,
  },
  catalogHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    gap: 12,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  sectionEyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.taupe,
  },
  sectionTitle: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 26,
    color: colors.inkPrimary,
    marginTop: 2,
  },
  countText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.sansRegular,
    fontSize: 13.5,
    color: colors.inkPrimary,
  },
  pillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  filterPillActive: {
    backgroundColor: colors.inkPrimary,
    borderColor: colors.inkPrimary,
  },
  filterPillText: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkSecondary,
  },
  filterPillTextActive: {
    color: colors.white,
  },
  sortRow: {
    gap: 8,
    alignItems: "center",
    paddingBottom: 4,
  },
  sortLead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginRight: 2,
  },
  sortLeadText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    color: colors.inkMuted,
  },
  sortPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.stone,
  },
  sortPillActive: {
    backgroundColor: colors.hero,
  },
  sortPillText: {
    fontFamily: fonts.sansMedium,
    fontSize: 11.5,
    color: colors.inkPrimary,
  },
  sortPillTextActive: {
    color: colors.white,
  },
  centerBox: {
    paddingVertical: 48,
    paddingHorizontal: spacing.xl,
    alignItems: "center",
    gap: 12,
  },
  loadingHint: {
    fontFamily: fonts.sansRegular,
    fontSize: 12.5,
    color: colors.inkMuted,
  },
  emptyTitle: {
    fontFamily: fonts.editorialMedium,
    fontSize: 18,
    color: colors.inkPrimary,
  },
  resetBtn: {
    backgroundColor: colors.inkPrimary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  resetBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.white,
  },
  footerWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: 20,
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
  },
  pageBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    backgroundColor: colors.surface,
  },
  pageBtnDisabled: {
    opacity: 0.4,
  },
  pageBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: colors.inkPrimary,
  },
  pageIndicator: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.inkSecondary,
  },
  newsletterCard: {
    backgroundColor: colors.stone,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: 8,
  },
  newsEyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.hero,
  },
  newsTitle: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 20,
    color: colors.inkPrimary,
  },
  newsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6,
  },
  newsInput: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    height: 42,
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkPrimary,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  newsBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  newsBtnText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12.5,
    color: colors.white,
  },
});
