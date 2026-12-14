import { createSelector, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { BasketItem, CouponValidationResponse, CustomerBasket } from "@/types/api";
import { clearAuth } from "./authSlice";

export interface BasketState {
  basketId: string | null;
  items: BasketItem[];
  paymentIntentId: string | null;
  appliedCoupon: CouponValidationResponse | null;
}

const initialState: BasketState = {
  basketId: null,
  items: [],
  paymentIntentId: null,
  appliedCoupon: null,
};

const basketSlice = createSlice({
  name: "basket",
  initialState,
  reducers: {
    setBasket(state, action: PayloadAction<CustomerBasket | null>) {
      if (!action.payload) {
        state.basketId = null;
        state.items = [];
        state.paymentIntentId = null;
        state.appliedCoupon = null;
        return;
      }
      state.basketId = action.payload.id;
      state.items = action.payload.items ?? [];
      state.paymentIntentId = action.payload.paymentIntentId ?? null;
    },
    setAppliedCoupon(state, action: PayloadAction<CouponValidationResponse | null>) {
      state.appliedCoupon = action.payload;
    },
    resetBasket(state) {
      state.basketId = null;
      state.items = [];
      state.paymentIntentId = null;
      state.appliedCoupon = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(clearAuth, () => initialState);
  },
});

export const { setBasket, setAppliedCoupon, resetBasket } = basketSlice.actions;

export const selectBasketState = (state: { basket: BasketState }) => state.basket;
export const selectBasketItems = (state: { basket: BasketState }) => state.basket.items;
export const selectAppliedCoupon = (state: { basket: BasketState }) => state.basket.appliedCoupon;

export const selectBasketItemCount = createSelector(selectBasketItems, (items) =>
  items.reduce((sum, item) => sum + item.quantity, 0)
);

export const selectBasketSubtotal = createSelector(selectBasketItems, (items) =>
  items.reduce((sum, item) => sum + item.price * item.quantity, 0)
);

export const selectBasketDiscount = createSelector(
  [selectBasketItems, selectAppliedCoupon],
  (items, coupon) => {
    if (!coupon || !coupon.valid || coupon.discountPercent <= 0) return 0;
    const applicable = new Set(coupon.applicableProductIds ?? []);
    const eligibleTotal = items
      .filter((item) => applicable.size === 0 || applicable.has(item.productId))
      .reduce((sum, item) => sum + item.price * item.quantity, 0);
    return Math.round(eligibleTotal * (coupon.discountPercent / 100) * 100) / 100;
  }
);

export function computeNextBagQuantity(currentQuantity: number, delta: number): number {
  return Math.max(0, Math.trunc(currentQuantity) + Math.trunc(delta));
}

export default basketSlice.reducer;
