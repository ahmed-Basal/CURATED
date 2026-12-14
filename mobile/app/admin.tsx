import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FolderPlus,
  ImagePlus,
  Mail,
  MessageSquare,
  Package,
  Pencil,
  Send,
  Shield,
  Trash2,
  Users,
} from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { FloatingBottomNav } from "@/components/FloatingBottomNav";
import { formatShortDate, formatUsd, resolveImageUrl } from "@/config/env";
import {
  extractApiErrorMessage,
  useCreateCategoryMutation,
  useCreateProductMutation,
  useDeleteCategoryMutation,
  useDeleteProductMutation,
  useGetAdminUsersQuery,
  useGetCategoriesQuery,
  useGetChatConversationsQuery,
  useGetProductsQuery,
  useSendAdminEmailMutation,
  useUpdateCategoryMutation,
  useUpdateProductMutation,
  useUpdateUserRoleMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  selectCurrentUser,
  selectIsAdmin,
  selectIsAuthenticated,
} from "@/store/slices/authSlice";
import { pushEmailEvent, selectEmailEvents, showToast } from "@/store/slices/uiSlice";
import {
  COLOR_PALETTE_PRESETS,
  SIZE_PRESETS,
  colors,
  fonts,
  radii,
  spacing,
} from "@/theme/tokens";
import type { CategoryDto, ProductItem } from "@/types/api";

type AdminTab = "products" | "categories" | "users" | "chat" | "emails";

interface PickedPhoto {
  uri: string;
  name: string;
  type: string;
}

export default function AdminDashboardScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isAdmin = useAppSelector(selectIsAdmin);
  const currentUser = useAppSelector(selectCurrentUser);
  const emailEvents = useAppSelector(selectEmailEvents);

  const [tab, setTab] = useState<AdminTab>("products");

  // Queries
  const { data: pagedProducts, isLoading: loadingProducts } = useGetProductsQuery(
    { pageNumber: 1, pageSize: 50 },
    { skip: !isAdmin }
  );
  const { data: categories = [] } = useGetCategoriesQuery(undefined, { skip: !isAdmin });
  const { data: adminUsers = [], isLoading: loadingUsers } = useGetAdminUsersQuery(
    undefined,
    { skip: !isAdmin || tab !== "users" }
  );
  const { data: conversations = [], isLoading: loadingChats } =
    useGetChatConversationsQuery(undefined, { skip: !isAdmin || tab !== "chat" });

  // Mutations
  const [createProduct, { isLoading: creatingProd }] = useCreateProductMutation();
  const [updateProduct, { isLoading: updatingProd }] = useUpdateProductMutation();
  const [deleteProduct] = useDeleteProductMutation();

  const [createCategory, { isLoading: creatingCat }] = useCreateCategoryMutation();
  const [updateCategory, { isLoading: updatingCat }] = useUpdateCategoryMutation();
  const [deleteCategory] = useDeleteCategoryMutation();

  const [updateUserRole] = useUpdateUserRoleMutation();
  const [sendAdminEmail, { isLoading: sendingEmail }] = useSendAdminEmailMutation();

  // Product form state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodName, setProdName] = useState("");
  const [prodBrand, setProdBrand] = useState("CURATED");
  const [prodMaterial, setProdMaterial] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodNewPrice, setProdNewPrice] = useState("");
  const [prodOldPrice, setProdOldPrice] = useState("");
  const [prodStock, setProdStock] = useState("10");
  const [prodCategoryId, setProdCategoryId] = useState<number | null>(null);
  const [prodColors, setProdColors] = useState<string[]>(["#1A1C1E"]);
  const [prodSizes, setProdSizes] = useState<string[]>(["S", "M", "L"]);
  const [prodCouponCode, setProdCouponCode] = useState("");
  const [prodCouponPercent, setProdCouponPercent] = useState("");
  const [pickedPhotos, setPickedPhotos] = useState<PickedPhoto[]>([]);

  // Category form state
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  // Email form state
  const [emailTo, setEmailTo] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");

  if (!isAuthenticated || !isAdmin) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title="Admin Center" />
        <View style={styles.center}>
          <Shield size={36} color={colors.taupe} />
          <Text style={styles.deniedTitle}>Admin Authorization Required</Text>
          <Text style={styles.deniedCopy}>
            Sign in with an Admin account to access the 5-tab Atelier Command Center.
          </Text>
          <Pressable
            onPress={() => router.push("/auth/login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In as Admin</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName("");
    setProdBrand("CURATED");
    setProdMaterial("");
    setProdDesc("");
    setProdNewPrice("");
    setProdOldPrice("");
    setProdStock("10");
    setProdCategoryId(categories[0]?.id ?? null);
    setProdColors(["#1A1C1E"]);
    setProdSizes(["S", "M", "L"]);
    setProdCouponCode("");
    setProdCouponPercent("");
    setPickedPhotos([]);
  };

  const startEditProduct = (p: ProductItem) => {
    setEditingProductId(p.id);
    setProdName(p.name);
    setProdBrand(p.brand);
    setProdMaterial(p.material);
    setProdDesc(p.description);
    setProdNewPrice(String(p.newPrice));
    setProdOldPrice(String(p.oldPrice));
    setProdStock(String(p.stockQuantity));
    setProdCategoryId(p.categoryId);
    setProdColors(p.colors.length ? p.colors : ["#1A1C1E"]);
    setProdSizes(p.sizes.length ? p.sizes : ["M"]);
    setProdCouponCode(p.couponCode ?? "");
    setProdCouponPercent(p.couponDiscountPercent ? String(p.couponDiscountPercent) : "");
    setPickedPhotos([]);
  };

  const handlePickPhotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      dispatch(showToast({ message: "Media library permission is required.", tone: "error" }));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: editingProductId === null,
      quality: 0.8,
    });
    if (!result.canceled && result.assets.length > 0) {
      const mapped: PickedPhoto[] = result.assets.map((asset, idx) => ({
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}-${idx}.jpg`,
        type: asset.mimeType ?? "image/jpeg",
      }));
      setPickedPhotos(mapped);
    }
  };

  const handleSaveProduct = async () => {
    const categoryId = prodCategoryId ?? categories[0]?.id;
    if (!prodName.trim() || !prodDesc.trim() || !prodNewPrice || !categoryId) {
      dispatch(
        showToast({
          message: "Name, description, price, and category are required.",
          tone: "error",
        })
      );
      return;
    }

    const formData = new FormData();
    formData.append("Name", prodName.trim());
    formData.append("Description", prodDesc.trim());
    formData.append("Brand", prodBrand.trim());
    formData.append("Material", prodMaterial.trim());
    formData.append("NewPrice", prodNewPrice.trim());
    formData.append("OldPrice", prodOldPrice.trim() || "0");
    formData.append("StockQuantity", prodStock.trim() || "0");
    formData.append("CategoryId", String(categoryId));
    prodColors.forEach((c) => formData.append("Colors", c));
    prodSizes.forEach((s) => formData.append("Sizes", s));
    if (prodCouponCode.trim()) {
      formData.append("CouponCode", prodCouponCode.trim().toUpperCase());
      formData.append("CouponDiscountPercent", prodCouponPercent.trim() || "0");
    }

    const appendFile = async (field: string, photo: PickedPhoto) => {
      if (Platform.OS === "web") {
        const resp = await fetch(photo.uri);
        const blob = await resp.blob();
        formData.append(field, blob, photo.name);
      } else {
        formData.append(field, {
          uri: photo.uri,
          name: photo.name,
          type: photo.type,
        } as unknown as Blob);
      }
    };

    if (editingProductId === null) {
      for (const p of pickedPhotos) {
        await appendFile("Photos", p);
      }
    } else if (pickedPhotos[0]) {
      await appendFile("Photo", pickedPhotos[0]);
    }

    try {
      if (editingProductId === null) {
        await createProduct(formData).unwrap();
        dispatch(showToast({ message: "Product created", tone: "success" }));
      } else {
        await updateProduct({ id: editingProductId, formData }).unwrap();
        dispatch(showToast({ message: "Product updated", tone: "success" }));
      }
      resetProductForm();
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Failed to save product."),
          tone: "error",
        })
      );
    }
  };

  const confirmDeleteProduct = (p: ProductItem) => {
    const run = async () => {
      try {
        await deleteProduct(p.id).unwrap();
        dispatch(showToast({ message: `Deleted ${p.name}` }));
      } catch (err) {
        dispatch(
          showToast({
            message: extractApiErrorMessage(err, "Could not delete product."),
            tone: "error",
          })
        );
      }
    };
    if (Platform.OS === "web") {
      void run();
      return;
    }
    Alert.alert("Delete Product", `Remove "${p.name}" from catalog?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void run() },
    ]);
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) {
      dispatch(showToast({ message: "Category name is required.", tone: "error" }));
      return;
    }
    try {
      if (editingCatId === null) {
        await createCategory({
          name: catName.trim(),
          description: catDesc.trim() || "Atelier collection",
        }).unwrap();
        dispatch(showToast({ message: "Category created", tone: "success" }));
      } else {
        await updateCategory({
          id: editingCatId,
          name: catName.trim(),
          description: catDesc.trim() || "Atelier collection",
        }).unwrap();
        dispatch(showToast({ message: "Category updated", tone: "success" }));
      }
      setEditingCatId(null);
      setCatName("");
      setCatDesc("");
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Failed to save category."),
          tone: "error",
        })
      );
    }
  };

  const handleDeleteCategory = async (c: CategoryDto) => {
    try {
      await deleteCategory(c.id).unwrap();
      dispatch(showToast({ message: `Deleted ${c.name}` }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not delete category."),
          tone: "error",
        })
      );
    }
  };

  const handleToggleRole = async (userId: string, currentRoles: string[]) => {
    const isCurrentlyAdmin = currentRoles.some((r) => r.toLowerCase() === "admin");
    const nextRole = isCurrentlyAdmin ? "Customer" : "Admin";
    try {
      await updateUserRole({ userId, role: nextRole }).unwrap();
      dispatch(showToast({ message: `Role updated to ${nextRole}`, tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not update user role."),
          tone: "error",
        })
      );
    }
  };

  const handleSendEmail = async () => {
    if (!emailTo.trim() || !emailSubject.trim() || !emailBody.trim()) {
      dispatch(showToast({ message: "Fill recipient, subject, and body.", tone: "error" }));
      return;
    }
    try {
      const res = await sendAdminEmail({
        to: emailTo.trim(),
        subject: emailSubject.trim(),
        htmlBody: `<p>${emailBody.trim()}</p>`,
      }).unwrap();
      dispatch(
        pushEmailEvent({
          jobId: res.trackingId,
          to: res.to,
          subject: res.subject,
          status: res.status,
          message: "Queued in Hangfire background worker",
          timestampUtc: new Date().toISOString(),
        })
      );
      setEmailTo("");
      setEmailSubject("");
      setEmailBody("");
      dispatch(showToast({ message: "Email queued in Hangfire", tone: "success" }));
    } catch (err) {
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Could not enqueue email."),
          tone: "error",
        })
      );
    }
  };

  const toggleMulti = (list: string[], value: string, setter: (next: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((v) => v !== value));
    } else {
      setter([...list, value]);
    }
  };

  const products = pagedProducts?.data ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Admin Center" />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabStrip}
        contentContainerStyle={styles.tabStripContent}
      >
        {(
          [
            { key: "products", label: "Products", icon: Package },
            { key: "categories", label: "Categories", icon: FolderPlus },
            { key: "users", label: "Users", icon: Users },
            { key: "chat", label: "Live Chat", icon: MessageSquare },
            { key: "emails", label: "Emails", icon: Mail },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              style={[styles.tabPill, active && styles.tabPillActive]}
            >
              <Icon size={14} color={active ? colors.white : colors.inkSecondary} />
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === "products" ? (
          <>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>
                  {editingProductId ? `Edit Product #${editingProductId}` : "Add New Piece"}
                </Text>
                {editingProductId ? (
                  <Pressable onPress={resetProductForm}>
                    <Text style={styles.cancelLink}>Cancel Edit</Text>
                  </Pressable>
                ) : null}
              </View>

              <TextInput
                value={prodName}
                onChangeText={setProdName}
                placeholder="Product name"
                placeholderTextColor={colors.inkMuted}
                style={styles.input}
              />
              <View style={styles.row2}>
                <TextInput
                  value={prodBrand}
                  onChangeText={setProdBrand}
                  placeholder="Brand"
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={prodMaterial}
                  onChangeText={setProdMaterial}
                  placeholder="Material"
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
              <TextInput
                value={prodDesc}
                onChangeText={setProdDesc}
                placeholder="Editorial description"
                placeholderTextColor={colors.inkMuted}
                multiline
                textAlignVertical="top"
                style={[styles.input, { height: 76, paddingTop: 10 }]}
              />
              <View style={styles.row3}>
                <TextInput
                  value={prodNewPrice}
                  onChangeText={setProdNewPrice}
                  placeholder="Price ($)"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="decimal-pad"
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={prodOldPrice}
                  onChangeText={setProdOldPrice}
                  placeholder="Old ($)"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="decimal-pad"
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={prodStock}
                  onChangeText={setProdStock}
                  placeholder="Stock"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="number-pad"
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
              <View style={styles.row2}>
                <TextInput
                  value={prodCouponCode}
                  onChangeText={setProdCouponCode}
                  placeholder="Coupon (optional)"
                  placeholderTextColor={colors.inkMuted}
                  autoCapitalize="characters"
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={prodCouponPercent}
                  onChangeText={setProdCouponPercent}
                  placeholder="Discount %"
                  placeholderTextColor={colors.inkMuted}
                  keyboardType="decimal-pad"
                  style={[styles.input, { flex: 1 }]}
                />
              </View>

              <Text style={styles.miniLabel}>CATEGORY</Text>
              <View style={styles.chipWrap}>
                {categories.map((cat) => {
                  const active = (prodCategoryId ?? categories[0]?.id) === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setProdCategoryId(cat.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.miniLabel}>COLORS</Text>
              <View style={styles.chipWrap}>
                {COLOR_PALETTE_PRESETS.map((c) => {
                  const active = prodColors.includes(c.hex);
                  return (
                    <Pressable
                      key={c.hex}
                      onPress={() => toggleMulti(prodColors, c.hex, setProdColors)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <View style={[styles.swatchDot, { backgroundColor: c.hex }]} />
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.miniLabel}>SIZES</Text>
              <View style={styles.chipWrap}>
                {SIZE_PRESETS.map((s) => {
                  const active = prodSizes.includes(s);
                  return (
                    <Pressable
                      key={s}
                      onPress={() => toggleMulti(prodSizes, s, setProdSizes)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {s}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable onPress={handlePickPhotos} style={styles.uploadBtn}>
                <ImagePlus size={16} color={colors.inkPrimary} />
                <Text style={styles.uploadBtnText}>
                  {pickedPhotos.length > 0
                    ? `${pickedPhotos.length} photo(s) selected`
                    : editingProductId
                      ? "Replace Product Photo (Optional)"
                      : "Pick Product Photos"}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSaveProduct}
                disabled={creatingProd || updatingProd}
                style={styles.primaryBtn}
              >
                {creatingProd || updatingProd ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {editingProductId ? "Save Changes" : "Create Product"}
                  </Text>
                )}
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Catalog ({products.length})</Text>
              {loadingProducts ? (
                <ActivityIndicator color={colors.inkPrimary} />
              ) : (
                products.map((p) => (
                  <View key={p.id} style={styles.listItem}>
                    <Image
                      source={{ uri: resolveImageUrl(p.photos[0]) }}
                      style={styles.itemThumb}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={styles.itemSub}>
                        {formatUsd(p.newPrice)} · Stock {p.stockQuantity} · {p.categoryName}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => startEditProduct(p)}
                      style={styles.iconAction}
                    >
                      <Pencil size={14} color={colors.inkPrimary} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmDeleteProduct(p)}
                      style={[styles.iconAction, { backgroundColor: colors.terracottaBg }]}
                    >
                      <Trash2 size={14} color={colors.terracotta} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}

        {tab === "categories" ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                {editingCatId ? `Edit Category #${editingCatId}` : "New Category"}
              </Text>
              <TextInput
                value={catName}
                onChangeText={setCatName}
                placeholder="Category name"
                placeholderTextColor={colors.inkMuted}
                style={styles.input}
              />
              <TextInput
                value={catDesc}
                onChangeText={setCatDesc}
                placeholder="Description"
                placeholderTextColor={colors.inkMuted}
                style={styles.input}
              />
              <Pressable
                onPress={handleSaveCategory}
                disabled={creatingCat || updatingCat}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {editingCatId ? "Update Category" : "Create Category"}
                </Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Categories ({categories.length})</Text>
              {categories.map((c) => (
                <View key={c.id} style={styles.listItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{c.name}</Text>
                    <Text style={styles.itemSub}>{c.description}</Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      setEditingCatId(c.id);
                      setCatName(c.name);
                      setCatDesc(c.description);
                    }}
                    style={styles.iconAction}
                  >
                    <Pencil size={14} color={colors.inkPrimary} />
                  </Pressable>
                  <Pressable
                    onPress={() => void handleDeleteCategory(c)}
                    style={[styles.iconAction, { backgroundColor: colors.terracottaBg }]}
                  >
                    <Trash2 size={14} color={colors.terracotta} />
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {tab === "users" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {loadingUsers ? "Registered Users" : `Registered Users (${adminUsers.length})`}
            </Text>
            {loadingUsers ? (
              <ActivityIndicator color={colors.inkPrimary} />
            ) : (
              adminUsers.map((u) => {
                const userIsAdmin = u.roles.some((r) => r.toLowerCase() === "admin");
                const isSelf = currentUser?.id === u.id;
                return (
                  <View key={u.id} style={styles.listItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>
                        {u.displayName}
                        {isSelf ? " (You)" : ""}
                      </Text>
                      <Text style={styles.itemSub}>{u.email}</Text>
                      <Text style={styles.itemSub}>
                        Orders: {u.ordersCount} · Wishlist: {u.favoritesCount}
                      </Text>
                    </View>
                    <Pressable
                      disabled={isSelf}
                      onPress={() => {
                        if (!isSelf) void handleToggleRole(u.id, u.roles);
                      }}
                      style={[
                        styles.roleToggle,
                        userIsAdmin && styles.roleToggleAdmin,
                        isSelf && { opacity: 0.45 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleToggleText,
                          userIsAdmin && { color: colors.white },
                        ]}
                      >
                        {userIsAdmin ? "Admin" : "Customer"}
                      </Text>
                    </Pressable>
                  </View>
                );
              })
            )}
          </View>
        ) : null}

        {tab === "chat" ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Client Concierge Threads ({conversations.length})
            </Text>
            {loadingChats ? (
              <ActivityIndicator color={colors.inkPrimary} />
            ) : conversations.length === 0 ? (
              <Text style={styles.itemSub}>No active client conversations yet.</Text>
            ) : (
              conversations.map((conv) => (
                <Pressable
                  key={conv.userId}
                  onPress={() =>
                    router.push({
                      pathname: "/chat",
                      params: { userId: conv.userId, name: conv.displayName },
                    })
                  }
                  style={styles.listItem}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{conv.displayName}</Text>
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {conv.lastMessage}
                    </Text>
                    <Text style={styles.itemSub}>
                      {conv.email} · {formatShortDate(conv.lastSentAt)}
                    </Text>
                  </View>
                  {conv.unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>{conv.unreadCount}</Text>
                    </View>
                  ) : null}
                </Pressable>
              ))
            )}
          </View>
        ) : null}

        {tab === "emails" ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Dispatch Hangfire Email</Text>
              <TextInput
                value={emailTo}
                onChangeText={setEmailTo}
                placeholder="Recipient email"
                placeholderTextColor={colors.inkMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />
              <TextInput
                value={emailSubject}
                onChangeText={setEmailSubject}
                placeholder="Subject"
                placeholderTextColor={colors.inkMuted}
                style={styles.input}
              />
              <TextInput
                value={emailBody}
                onChangeText={setEmailBody}
                placeholder="Message body"
                placeholderTextColor={colors.inkMuted}
                multiline
                textAlignVertical="top"
                style={[styles.input, { height: 84, paddingTop: 10 }]}
              />
              <Pressable
                onPress={handleSendEmail}
                disabled={sendingEmail}
                style={styles.primaryBtn}
              >
                <View style={styles.btnInner}>
                  <Send size={14} color={colors.white} />
                  <Text style={styles.primaryBtnText}>
                    {sendingEmail ? "Queueing..." : "Enqueue Email Job"}
                  </Text>
                </View>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>
                Recent Email Jobs ({emailEvents.length})
              </Text>
              {emailEvents.length === 0 ? (
                <Text style={styles.itemSub}>
                  Dispatched Hangfire email tracking IDs will appear here.
                </Text>
              ) : (
                emailEvents.map((e, idx) => (
                  <View key={`${e.jobId}-${idx}`} style={styles.listItem}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{e.subject}</Text>
                      <Text style={styles.itemSub}>
                        To: {e.to} · Status: {e.status}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>

      <FloatingBottomNav />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  deniedTitle: { fontFamily: fonts.editorialSemiBold, fontSize: 22, color: colors.inkPrimary },
  deniedCopy: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: colors.inkSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  tabStrip: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderHairline,
    backgroundColor: colors.surface,
  },
  tabStripContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: 8,
    alignItems: "center",
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  tabPillActive: { backgroundColor: colors.inkPrimary, borderColor: colors.inkPrimary },
  tabText: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.inkSecondary },
  tabTextActive: { color: colors.white },
  content: { padding: spacing.lg, paddingBottom: 112, gap: 16 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontFamily: fonts.editorialSemiBold, fontSize: 19, color: colors.inkPrimary },
  cancelLink: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.terracotta },
  input: {
    minWidth: 0,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    height: 44,
    fontFamily: fonts.sansRegular,
    fontSize: 13.5,
    color: colors.inkPrimary,
  },
  row2: { flexDirection: "row", gap: 8 },
  row3: { flexDirection: "row", gap: 8 },
  miniLabel: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10,
    letterSpacing: 1.5,
    color: colors.inkMuted,
    marginTop: 2,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  chipActive: { backgroundColor: colors.inkPrimary, borderColor: colors.inkPrimary },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 11.5, color: colors.inkPrimary },
  chipTextActive: { color: colors.white },
  swatchDot: {
    width: 10,
    height: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.2)",
  },
  uploadBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: colors.stone,
    borderRadius: radii.md,
    paddingVertical: 12,
  },
  uploadBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 12.5, color: colors.inkPrimary },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    paddingVertical: 13,
    paddingHorizontal: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  btnInner: { flexDirection: "row", alignItems: "center", gap: 6 },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.white },
  listItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 10,
  },
  itemThumb: { width: 46, height: 46, borderRadius: radii.sm, backgroundColor: colors.stone },
  itemTitle: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.inkPrimary },
  itemSub: { fontFamily: fonts.sansRegular, fontSize: 11.5, color: colors.inkMuted },
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.stone,
    alignItems: "center",
    justifyContent: "center",
  },
  roleToggle: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.stone,
  },
  roleToggleAdmin: { backgroundColor: colors.inkPrimary },
  roleToggleText: { fontFamily: fonts.sansSemiBold, fontSize: 11.5, color: colors.inkPrimary },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.terracotta,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  unreadText: { fontFamily: fonts.sansBold, fontSize: 11, color: colors.white },
});
