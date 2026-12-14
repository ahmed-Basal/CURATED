import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Check, Lock, Tag, Truck } from "lucide-react-native";
import { AppHeader } from "@/components/AppHeader";
import { formatUsd } from "@/config/env";
import { triggerNativeHaptic } from "@/services/nativeBridge";
import {
  extractApiErrorMessage,
  useCreateOrderMutation,
  useCreatePaymentIntentMutation,
  useGetDeliveryMethodsQuery,
  useValidateCouponMutation,
} from "@/store/api/curatedApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectCurrentUser, selectIsAuthenticated } from "@/store/slices/authSlice";
import {
  selectAppliedCoupon,
  selectBasketDiscount,
  selectBasketItems,
  selectBasketState,
  selectBasketSubtotal,
  setAppliedCoupon,
} from "@/store/slices/basketSlice";
import { showToast } from "@/store/slices/uiSlice";
import { colors, fonts, radii, spacing } from "@/theme/tokens";

export default function CheckoutScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();

  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectCurrentUser);
  const basketState = useAppSelector(selectBasketState);
  const items = useAppSelector(selectBasketItems);
  const subtotal = useAppSelector(selectBasketSubtotal);
  const appliedCoupon = useAppSelector(selectAppliedCoupon);
  const discount = useAppSelector(selectBasketDiscount);

  const { data: deliveryMethods = [], isLoading: loadingDelivery } =
    useGetDeliveryMethodsQuery();
  const [validateCoupon, { isLoading: isValidatingCoupon }] =
    useValidateCouponMutation();
  const [createPaymentIntent] = useCreatePaymentIntentMutation();
  const [createOrder, { isLoading: isPlacing }] = useCreateOrderMutation();

  const [firstName, setFirstName] = useState(user?.address?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.address?.lastName ?? "");
  const [street, setStreet] = useState(user?.address?.street ?? "");
  const [city, setCity] = useState(user?.address?.city ?? "");
  const [stateVal, setStateVal] = useState(user?.address?.state ?? "");
  const [zipCode, setZipCode] = useState(user?.address?.zipCode ?? "");
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<number | null>(null);
  const [couponInput, setCouponInput] = useState(appliedCoupon?.code ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (deliveryMethods.length > 0 && selectedDeliveryId === null) {
      setSelectedDeliveryId(deliveryMethods[0].id);
    }
  }, [deliveryMethods, selectedDeliveryId]);

  useEffect(() => {
    if (user?.address && !firstName) {
      setFirstName(user.address.firstName);
      setLastName(user.address.lastName);
      setStreet(user.address.street);
      setCity(user.address.city);
      setStateVal(user.address.state);
      setZipCode(user.address.zipCode);
    }
  }, [user, firstName]);

  if (!isAuthenticated) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <AppHeader showBack title="Checkout" />
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Sign in to complete checkout</Text>
          <Pressable
            onPress={() => router.push("/auth/login")}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const selectedMethod = deliveryMethods.find((m) => m.id === selectedDeliveryId);
  const shippingPrice = selectedMethod?.price ?? 0;
  const total = Math.max(0, subtotal - discount) + shippingPrice;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      dispatch(setAppliedCoupon(null));
      return;
    }
    try {
      const res = await validateCoupon({
        code,
        productIds: items.map((i) => i.productId),
      }).unwrap();
      if (res.valid) {
        dispatch(setAppliedCoupon(res));
        dispatch(showToast({ message: res.message || `Applied ${res.code}`, tone: "success" }));
      } else {
        dispatch(setAppliedCoupon(null));
        void triggerNativeHaptic("error");
        dispatch(showToast({ message: res.message || "Invalid coupon", tone: "error" }));
      }
    } catch (err) {
      void triggerNativeHaptic("error");
      dispatch(
        showToast({
          message: extractApiErrorMessage(err, "Coupon validation failed."),
          tone: "error",
        })
      );
    }
  };

  const handlePlaceOrder = async () => {
    setErrorMsg(null);
    if (items.length === 0) {
      setErrorMsg("Your bag is empty.");
      return;
    }
    if (!selectedDeliveryId) {
      setErrorMsg("Please select a delivery method.");
      return;
    }
    if (!firstName.trim() || !lastName.trim() || !street.trim() || !city.trim() || !stateVal.trim() || !zipCode.trim()) {
      setErrorMsg("Please complete all shipping address fields.");
      return;
    }

    try {
      // Optional Stripe PaymentIntent preparation when Stripe is configured on the server
      try {
        await createPaymentIntent({
          deliveryMethodId: selectedDeliveryId,
          couponCode: appliedCoupon?.valid ? appliedCoupon.code : null,
        }).unwrap();
      } catch {
        // Proceed gracefully when Stripe keys are not enabled in demo mode
      }

      const created = await createOrder({
        basketId: basketState.basketId,
        deliveryMethodId: selectedDeliveryId,
        couponCode: appliedCoupon?.valid ? appliedCoupon.code : null,
        shippingAddress: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          street: street.trim(),
          city: city.trim(),
          state: stateVal.trim(),
          zipCode: zipCode.trim(),
        },
      }).unwrap();

      void triggerNativeHaptic("success");
      dispatch(
        showToast({
          message: `Order #${created.id} confirmed!`,
          tone: "success",
        })
      );
      router.replace(`/orders/${created.id}`);
    } catch (err) {
      void triggerNativeHaptic("error");
      setErrorMsg(extractApiErrorMessage(err, "Could not place order."));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppHeader showBack title="Checkout" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionEyebrow}>01 · SHIPPING ADDRESS</Text>
            <View style={styles.row2}>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={street}
              onChangeText={setStreet}
              placeholder="Street address"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
            <View style={styles.row2}>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="City"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
              <TextInput
                value={stateVal}
                onChangeText={setStateVal}
                placeholder="State / Governorate"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1 }]}
              />
            </View>
            <TextInput
              value={zipCode}
              onChangeText={setZipCode}
              placeholder="Postal / ZIP Code"
              placeholderTextColor={colors.inkMuted}
              style={styles.input}
            />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeadRow}>
              <Truck size={15} color={colors.hero} />
              <Text style={styles.sectionEyebrow}>02 · DELIVERY METHOD</Text>
            </View>
            {loadingDelivery ? (
              <ActivityIndicator color={colors.inkPrimary} />
            ) : (
              deliveryMethods.map((m) => {
                const active = selectedDeliveryId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setSelectedDeliveryId(m.id)}
                    style={[styles.deliveryCard, active && styles.deliveryCardActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.deliveryName}>{m.name}</Text>
                      <Text style={styles.deliveryDesc}>
                        {m.description} · {m.deliveryTime}
                      </Text>
                    </View>
                    <Text style={styles.deliveryPrice}>
                      {m.price === 0 ? "Free" : formatUsd(m.price)}
                    </Text>
                    {active ? <Check size={16} color={colors.inkPrimary} /> : null}
                  </Pressable>
                );
              })
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeadRow}>
              <Tag size={15} color={colors.hero} />
              <Text style={styles.sectionEyebrow}>03 · PROMO / COUPON CODE</Text>
            </View>
            <View style={styles.couponRow}>
              <TextInput
                value={couponInput}
                onChangeText={setCouponInput}
                placeholder="Enter code (e.g. ATELIER10)"
                placeholderTextColor={colors.inkMuted}
                autoCapitalize="characters"
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                onPress={handleApplyCoupon}
                disabled={isValidatingCoupon}
                style={styles.applyBtn}
              >
                <Text style={styles.applyBtnText}>
                  {isValidatingCoupon ? "..." : "Apply"}
                </Text>
              </Pressable>
            </View>
            {appliedCoupon?.valid ? (
              <Text style={styles.couponSuccess}>
                ✓ {appliedCoupon.code} ({appliedCoupon.discountPercent}% off applied)
              </Text>
            ) : null}
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Order Summary ({items.length})</Text>
            {items.map((item, idx) => (
              <View key={`${item.productId}-${idx}`} style={styles.summaryLine}>
                <Text style={styles.summaryKey} numberOfLines={1}>
                  {item.quantity}× {item.name}
                </Text>
                <Text style={styles.summaryVal}>
                  {formatUsd(item.price * item.quantity)}
                </Text>
              </View>
            ))}

            <View style={styles.divider} />

            <View style={styles.summaryLine}>
              <Text style={styles.summaryKey}>Subtotal</Text>
              <Text style={styles.summaryVal}>{formatUsd(subtotal)}</Text>
            </View>
            {discount > 0 ? (
              <View style={styles.summaryLine}>
                <Text style={[styles.summaryKey, { color: colors.sage }]}>Discount</Text>
                <Text style={[styles.summaryVal, { color: colors.sage }]}>
                  -{formatUsd(discount)}
                </Text>
              </View>
            ) : null}
            <View style={styles.summaryLine}>
              <Text style={styles.summaryKey}>Shipping</Text>
              <Text style={styles.summaryVal}>
                {shippingPrice === 0 ? "Free" : formatUsd(shippingPrice)}
              </Text>
            </View>
            <View style={[styles.summaryLine, { marginTop: 6 }]}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalValue}>{formatUsd(total)}</Text>
            </View>
          </View>

          <Pressable
            onPress={handlePlaceOrder}
            disabled={isPlacing || items.length === 0}
            style={[
              styles.primaryBtn,
              (isPlacing || items.length === 0) && { opacity: 0.5 },
            ]}
          >
            {isPlacing ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <View style={styles.btnInner}>
                <Lock size={15} color={colors.white} />
                <Text style={styles.primaryBtnText}>
                  Place Order · {formatUsd(total)}
                </Text>
              </View>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 },
  emptyTitle: { fontFamily: fonts.editorialMedium, fontSize: 20, color: colors.inkPrimary },
  content: { padding: spacing.lg, gap: 18, paddingBottom: 48 },
  errorBox: { backgroundColor: colors.terracottaBg, borderRadius: radii.md, padding: 12 },
  errorText: { fontFamily: fonts.sansMedium, fontSize: 12.5, color: colors.terracotta },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: spacing.lg,
    gap: 10,
  },
  sectionHeadRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sectionEyebrow: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 10.5,
    letterSpacing: 1.6,
    color: colors.hero,
  },
  row2: { flexDirection: "row", gap: 10 },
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
  deliveryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.white,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    padding: 12,
  },
  deliveryCardActive: { borderColor: colors.inkPrimary, borderWidth: 1.5 },
  deliveryName: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, color: colors.inkPrimary },
  deliveryDesc: { fontFamily: fonts.sansRegular, fontSize: 11.5, color: colors.inkMuted },
  deliveryPrice: { fontFamily: fonts.sansBold, fontSize: 13, color: colors.inkPrimary },
  couponRow: { flexDirection: "row", gap: 8 },
  applyBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.md,
    paddingHorizontal: 18,
    justifyContent: "center",
  },
  applyBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 12.5, color: colors.white },
  couponSuccess: { fontFamily: fonts.sansSemiBold, fontSize: 12, color: colors.sage },
  summaryCard: {
    backgroundColor: colors.stone,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
  },
  summaryTitle: {
    fontFamily: fonts.editorialSemiBold,
    fontSize: 18,
    color: colors.inkPrimary,
    marginBottom: 4,
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  summaryKey: { fontFamily: fonts.sansRegular, fontSize: 13, color: colors.inkSecondary, flex: 1 },
  summaryVal: { fontFamily: fonts.sansSemiBold, fontSize: 13, color: colors.inkPrimary },
  divider: { height: 1, backgroundColor: colors.borderHover, marginVertical: 4 },
  totalLabel: { fontFamily: fonts.sansBold, fontSize: 15, color: colors.inkPrimary },
  totalValue: { fontFamily: fonts.sansBold, fontSize: 19, color: colors.inkPrimary },
  primaryBtn: {
    backgroundColor: colors.inkPrimary,
    borderRadius: radii.pill,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  btnInner: { flexDirection: "row", alignItems: "center", gap: 8 },
  primaryBtnText: { fontFamily: fonts.sansSemiBold, fontSize: 14, color: colors.white },
});
