import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { configureStore } from "@reduxjs/toolkit";
import { buildQueryString, formatUsd } from "../../config/env.ts";
import authReducer, {
  clearAuth,
  markHydrated,
  selectIsAdmin,
  selectIsAuthenticated,
  selectIsHydratingSession,
  setCredentials,
  setUser,
} from "../slices/authSlice.ts";
import basketReducer, {
  computeNextBagQuantity,
  selectBasketDiscount,
  selectBasketItemCount,
  selectBasketSubtotal,
  setAppliedCoupon,
  setBasket,
} from "../slices/basketSlice.ts";
import chatReducer, {
  hydrateConversation,
  markConversationReadLocally,
  receiveChatMessage,
  selectHubConnectionState,
  selectMessagesForConversation,
  setConnectionState,
} from "../slices/chatSlice.ts";
import uiReducer, {
  closeBagDrawer,
  openBagDrawer,
  pushEmailEvent,
  resetFilters,
  selectEmailEvents,
  selectFilters,
  selectIsBagDrawerOpen,
  selectToast,
  setCategoryId,
  setPageNumber,
  setSearch,
  setSort,
  showToast,
  toggleInStockOnly,
} from "../slices/uiSlice.ts";

function makeTestStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      basket: basketReducer,
      chat: chatReducer,
      ui: uiReducer,
    },
  });
}

describe("CURATED Mobile Redux Store", () => {
  it("manages JWT credentials, RBAC selectors, and cascades clearAuth across slices", () => {
    const store = makeTestStore();
    assert.equal(selectIsAuthenticated(store.getState()), false);
    assert.equal(selectIsAdmin(store.getState()), false);

    store.dispatch(markHydrated());
    store.dispatch(
      setCredentials({
        accessToken: "jwt-access-1",
        refreshToken: "refresh-64b-1",
        refreshTokenExpiration: "2026-12-14T00:00:00Z",
      })
    );
    store.dispatch(
      setUser({
        id: "user-1",
        email: "admin@shopping.com",
        userName: "admin",
        displayName: "Atelier Admin",
        roles: ["Admin"],
      })
    );

    assert.equal(selectIsAuthenticated(store.getState()), true);
    assert.equal(selectIsAdmin(store.getState()), true);

    store.dispatch(
      setBasket({
        id: "user-1",
        items: [
          {
            productId: 1,
            name: "Wool Trench Coat",
            price: 420,
            pictureUrl: "/images/products/wool-trench-coat.jpg",
            quantity: 1,
          },
        ],
      })
    );
    store.dispatch(
      receiveChatMessage({
        id: 101,
        conversationUserId: "user-1",
        senderId: "user-1",
        senderName: "Atelier Admin",
        senderRole: "Admin",
        content: "Hello",
        sentAt: "2026-12-07T06:00:00Z",
        isRead: false,
      })
    );

    // Signing out clears auth, basket, and chat atomically via extraReducers
    store.dispatch(clearAuth());
    assert.equal(selectIsAuthenticated(store.getState()), false);
    assert.equal(selectBasketItemCount(store.getState()), 0);
    assert.equal(selectMessagesForConversation("user-1")(store.getState()).length, 0);
  });

  it("computes basket item counts, subtotals, and product-scoped coupon discounts accurately", () => {
    const store = makeTestStore();
    store.dispatch(
      setBasket({
        id: "cust-42",
        items: [
          {
            productId: 10,
            name: "Merino Turtleneck",
            price: 180,
            pictureUrl: "/images/products/merino-turtleneck.jpg",
            color: "#1A1C1E",
            size: "M",
            quantity: 2,
          },
          {
            productId: 20,
            name: "Cashmere Cap",
            price: 90,
            pictureUrl: "/images/products/cashmere-cap.jpg",
            quantity: 1,
          },
        ],
      })
    );

    assert.equal(selectBasketItemCount(store.getState()), 3);
    assert.equal(selectBasketSubtotal(store.getState()), 450);

    // 15% coupon applicable only to product 10 ($360 * 0.15 = $54)
    store.dispatch(
      setAppliedCoupon({
        valid: true,
        code: "WINTER15",
        discountPercent: 15,
        applicableProductIds: [10],
        message: "Applied",
      })
    );
    assert.equal(selectBasketDiscount(store.getState()), 54);
  });

  it("resets pagination whenever catalog filters change and tracks bag drawer & toast", () => {
    const store = makeTestStore();
    store.dispatch(setPageNumber(3));
    assert.equal(selectFilters(store.getState()).pageNumber, 3);

    store.dispatch(setSearch("suede"));
    assert.equal(selectFilters(store.getState()).pageNumber, 1);
    assert.equal(selectFilters(store.getState()).search, "suede");

    store.dispatch(setCategoryId(2));
    store.dispatch(toggleInStockOnly());
    store.dispatch(setSort("priceAsc"));
    assert.equal(selectFilters(store.getState()).inStockOnly, true);
    assert.equal(selectFilters(store.getState()).sort, "priceAsc");

    store.dispatch(resetFilters());
    assert.deepEqual(selectFilters(store.getState()), {
      search: "",
      categoryId: null,
      inStockOnly: false,
      sort: "",
      pageNumber: 1,
    });

    store.dispatch(openBagDrawer());
    assert.equal(selectIsBagDrawerOpen(store.getState()), true);
    store.dispatch(closeBagDrawer());
    assert.equal(selectIsBagDrawerOpen(store.getState()), false);

    store.dispatch(showToast({ message: "Added to bag", tone: "success" }));
    assert.equal(selectToast(store.getState())?.message, "Added to bag");

    for (let i = 0; i < 45; i++) {
      store.dispatch(
        pushEmailEvent({
          jobId: `job-${i}`,
          to: "c@curated.test",
          subject: `Subject ${i}`,
          status: "queued",
          timestampUtc: "2026-12-07T06:00:00Z",
        })
      );
    }
    assert.equal(selectEmailEvents(store.getState()).length, 40);
  });

  it("deduplicates real-time SignalR messages and marks peer messages read locally", () => {
    const store = makeTestStore();
    store.dispatch(setConnectionState("connected"));
    assert.equal(selectHubConnectionState(store.getState()), "connected");

    const msg = {
      id: 501,
      conversationUserId: "cust-1",
      senderId: "admin-1",
      senderName: "Concierge",
      senderRole: "Admin",
      content: "Your order is prepared.",
      sentAt: "2026-12-07T06:10:00Z",
      isRead: false,
    };

    store.dispatch(hydrateConversation({ conversationUserId: "cust-1", messages: [msg] }));
    store.dispatch(receiveChatMessage(msg)); // duplicate id should be ignored
    assert.equal(selectMessagesForConversation("cust-1")(store.getState()).length, 1);

    store.dispatch(
      markConversationReadLocally({
        conversationUserId: "cust-1",
        readerUserId: "cust-1",
      })
    );
    assert.equal(selectMessagesForConversation("cust-1")(store.getState())[0].isRead, true);
  });

  it("builds Hermes-safe query strings without URLSearchParams and tracks session hydration", () => {
    const qs = buildQueryString({
      search: "cashmere & wool",
      categoryId: 3,
      inStockOnly: "true",
      sort: "",
      brand: undefined,
      pageNumber: 1,
      pageSize: 8,
    });
    assert.equal(
      qs,
      "search=cashmere%20%26%20wool&categoryId=3&inStockOnly=true&pageNumber=1&pageSize=8"
    );
    assert.equal(formatUsd(180), "$180");
    assert.equal(formatUsd(19.5), "$19.50");

    const store = makeTestStore();
    assert.equal(selectIsHydratingSession(store.getState()), true);
    store.dispatch(markHydrated());
    assert.equal(selectIsHydratingSession(store.getState()), false);
    store.dispatch(setCredentials({ accessToken: "tok", refreshToken: "ref" }));
    assert.equal(selectIsHydratingSession(store.getState()), true);
    store.dispatch(
      setUser({
        id: "u1",
        email: "c@curated.test",
        userName: "c",
        displayName: "Client",
        roles: ["Customer"],
      })
    );
    assert.equal(selectIsHydratingSession(store.getState()), false);
  });

  it("computes absolute next bag quantities from +/- deltas without deleting on decrement or resetting on increment", () => {
    // Regression test for P0 BagDrawerModal bug (previously sent raw -1/+1 delta directly)
    assert.equal(computeNextBagQuantity(3, -1), 2);
    assert.equal(computeNextBagQuantity(2, -1), 1);
    assert.equal(computeNextBagQuantity(1, -1), 0);
    assert.equal(computeNextBagQuantity(0, -1), 0);
    assert.equal(computeNextBagQuantity(1, 1), 2);
    assert.equal(computeNextBagQuantity(4, 1), 5);
  });
});
