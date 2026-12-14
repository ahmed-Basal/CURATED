import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { API_BASE_URL, buildQueryString } from "@/config/env";
import { tokenStorage } from "@/services/secureStorage";
import type {
  AddressDto,
  AdminUserDto,
  ApiMessageResponse,
  AuthResponse,
  CategoryDto,
  ChatConversationDto,
  ChatMessageDto,
  CouponValidationResponse,
  CreateOrderResponse,
  CurrentUser,
  CustomerBasket,
  DeliveryMethod,
  FavoriteItem,
  OrderDetail,
  OrderSummary,
  PagedProducts,
  PaymentIntentResponse,
  ProductComment,
  ProductItem,
  ProductQueryParams,
  UpsertBasketItemRequest,
} from "@/types/api";
import { clearAuth, setCredentials, setUser, type AuthState } from "../slices/authSlice";
import { resetBasket, setBasket } from "../slices/basketSlice";

interface AuthAwareRootState {
  auth: AuthState;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${API_BASE_URL}/api/v1`,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as AuthAwareRootState).auth.accessToken;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

let inflightRefresh: Promise<boolean> | null = null;

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const requestUrl = typeof args === "string" ? args : args.url;
  const isAuthEndpoint =
    requestUrl.includes("/auth/login") ||
    requestUrl.includes("/auth/register") ||
    requestUrl.includes("/auth/refresh-token");

  if (result.error && result.error.status === 401 && !isAuthEndpoint) {
    const refreshToken = (api.getState() as AuthAwareRootState).auth.refreshToken;
    if (!refreshToken) {
      api.dispatch(clearAuth());
      await tokenStorage.clear();
      return result;
    }

    if (!inflightRefresh) {
      inflightRefresh = (async () => {
        const refreshRes = await rawBaseQuery(
          {
            url: "/auth/refresh-token",
            method: "POST",
            body: { token: refreshToken },
          },
          api,
          extraOptions
        );

        const data = refreshRes.data as AuthResponse | undefined;
        if (data?.isAuthenticated && data.token && data.refreshToken) {
          api.dispatch(
            setCredentials({
              accessToken: data.token,
              refreshToken: data.refreshToken,
              refreshTokenExpiration: data.refreshTokenExpiration,
            })
          );
          await tokenStorage.save(data.token, data.refreshToken);
          return true;
        }

        api.dispatch(clearAuth());
        await tokenStorage.clear();
        return false;
      })().finally(() => {
        inflightRefresh = null;
      });
    }

    const refreshed = await inflightRefresh;
    if (refreshed) {
      result = await rawBaseQuery(args, api, extraOptions);
    }
  }

  return result;
};

export function extractApiErrorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (!error || typeof error !== "object") return fallback;
  const err = error as { data?: unknown; error?: string; message?: string };
  if (err.data && typeof err.data === "object") {
    const payload = err.data as {
      message?: string;
      detail?: string;
      title?: string;
      errors?: Record<string, string[]>;
    };
    if (payload.errors) {
      const firstKey = Object.keys(payload.errors)[0];
      if (firstKey && payload.errors[firstKey]?.[0]) {
        return payload.errors[firstKey][0];
      }
    }
    if (payload.message) return payload.message;
    if (payload.detail) return payload.detail;
    if (payload.title) return payload.title;
  }
  if (typeof err.data === "string" && err.data.trim()) return err.data;
  if (err.error) return err.error;
  if (err.message) return err.message;
  return fallback;
}

export const curatedApi = createApi({
  reducerPath: "curatedApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Me",
    "Products",
    "Product",
    "Categories",
    "Basket",
    "Favorites",
    "Comments",
    "Orders",
    "Chat",
    "AdminUsers",
  ],
  endpoints: (builder) => ({
    // --- Account & Auth ---
    getMe: builder.query<CurrentUser, void>({
      query: () => "/account/me",
      providesTags: ["Me"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setUser(data));
        } catch {
          // handled by baseQueryWithReauth
        }
      },
    }),

    login: builder.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({
        url: "/auth/login",
        method: "POST",
        body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        if (data.isAuthenticated && data.token && data.refreshToken) {
          dispatch(
            setCredentials({
              accessToken: data.token,
              refreshToken: data.refreshToken,
              refreshTokenExpiration: data.refreshTokenExpiration,
            })
          );
          await tokenStorage.save(data.token, data.refreshToken);
          dispatch(curatedApi.util.invalidateTags(["Me", "Basket", "Favorites", "Orders"]));
        }
      },
    }),

    register: builder.mutation<
      { message: string; emailTrackingId: string },
      { email: string; userName: string; displayName: string; password: string }
    >({
      query: (body) => ({
        url: "/auth/register",
        method: "POST",
        body,
      }),
    }),

    activateEmail: builder.mutation<
      ApiMessageResponse & {
        token?: string | null;
        refreshToken?: string | null;
        refreshTokenExpiration?: string | null;
      },
      { email: string; code: string }
    >({
      query: (body) => ({
        url: "/auth/activate-email",
        method: "POST",
        body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.token && data.refreshToken) {
            dispatch(
              setCredentials({
                accessToken: data.token,
                refreshToken: data.refreshToken,
                refreshTokenExpiration: data.refreshTokenExpiration,
              })
            );
            await tokenStorage.save(data.token, data.refreshToken);
            dispatch(curatedApi.util.invalidateTags(["Me", "Basket", "Favorites", "Orders"]));
          }
        } catch {
          // handled by caller
        }
      },
    }),

    resendVerification: builder.mutation<
      { message: string; emailTrackingId: string },
      { email: string }
    >({
      query: (body) => ({
        url: "/auth/resend-verification",
        method: "POST",
        body,
      }),
    }),

    forgotPassword: builder.mutation<
      { message: string; emailTrackingId?: string | null },
      { email: string }
    >({
      query: (body) => ({
        url: "/auth/forgot-password",
        method: "POST",
        body,
      }),
    }),

    resetPassword: builder.mutation<
      ApiMessageResponse,
      { email: string; code: string; newPassword: string }
    >({
      query: (body) => ({
        url: "/auth/reset-password",
        method: "POST",
        body,
      }),
    }),

    changePassword: builder.mutation<
      ApiMessageResponse,
      { email: string; oldPassword: string; newPassword: string }
    >({
      query: (body) => ({
        url: "/auth/change-password",
        method: "POST",
        body,
      }),
    }),

    updateAddress: builder.mutation<ApiMessageResponse, AddressDto>({
      query: (body) => ({
        url: "/account/address",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Me"],
    }),

    logout: builder.mutation<ApiMessageResponse, { token?: string | null } | void>({
      query: (arg) => ({
        url: "/auth/revoke-token",
        method: "POST",
        body: { token: arg && "token" in arg ? arg.token : undefined },
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          await tokenStorage.clear();
          dispatch(clearAuth());
          dispatch(curatedApi.util.resetApiState());
        }
      },
    }),

    // --- Categories ---
    getCategories: builder.query<CategoryDto[], void>({
      query: () => "/categories",
      providesTags: ["Categories"],
    }),

    createCategory: builder.mutation<CategoryDto, { name: string; description: string }>({
      query: (body) => ({
        url: "/categories",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Categories"],
    }),

    updateCategory: builder.mutation<
      ApiMessageResponse,
      { id: number; name: string; description: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/categories/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Categories"],
    }),

    deleteCategory: builder.mutation<ApiMessageResponse, number>({
      query: (id) => ({
        url: `/categories/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Categories"],
    }),

    // --- Products ---
    getProducts: builder.query<PagedProducts, ProductQueryParams | void>({
      query: (params) => {
        const p = params ?? {};
        const qs = buildQueryString({
          search: p.search,
          categoryId: p.categoryId,
          brand: p.brand,
          inStockOnly: p.inStockOnly ? "true" : undefined,
          sort: p.sort,
          pageNumber: p.pageNumber ?? 1,
          pageSize: p.pageSize ?? 8,
        });
        return `/products?${qs}`;
      },
      providesTags: ["Products"],
    }),

    getProductById: builder.query<ProductItem, number>({
      query: (id) => `/products/${id}`,
      providesTags: (_res, _err, id) => [{ type: "Product", id }],
    }),

    createProduct: builder.mutation<{ id: number; name: string }, FormData>({
      query: (formData) => ({
        url: "/products",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Products"],
    }),

    updateProduct: builder.mutation<ApiMessageResponse, { id: number; formData: FormData }>({
      query: ({ id, formData }) => ({
        url: `/products/${id}`,
        method: "PUT",
        body: formData,
      }),
      invalidatesTags: (_res, _err, { id }) => ["Products", { type: "Product", id }],
    }),

    deleteProduct: builder.mutation<ApiMessageResponse, number>({
      query: (id) => ({
        url: `/products/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Products"],
    }),

    validateCoupon: builder.mutation<
      CouponValidationResponse,
      { code: string; productIds?: number[] }
    >({
      query: (body) => ({
        url: "/coupons/validate",
        method: "POST",
        body,
      }),
    }),

    // --- Basket (Redis) ---
    getBasket: builder.query<CustomerBasket, void>({
      query: () => "/basket",
      providesTags: ["Basket"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setBasket(data));
        } catch {
          // ignore unauthenticated
        }
      },
    }),

    upsertBasketItem: builder.mutation<CustomerBasket, UpsertBasketItemRequest>({
      query: (body) => ({
        url: "/basket/items",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Basket"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setBasket(data));
        } catch {
          // handled by caller
        }
      },
    }),

    clearBasket: builder.mutation<void, void>({
      query: () => ({
        url: "/basket",
        method: "DELETE",
      }),
      invalidatesTags: ["Basket"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(resetBasket());
        } catch {
          // handled by caller
        }
      },
    }),

    // --- Favorites (Wishlist) ---
    getFavorites: builder.query<FavoriteItem[], void>({
      query: () => "/favorites",
      providesTags: ["Favorites"],
    }),

    toggleFavorite: builder.mutation<{ productId: number; isFavorited: boolean }, number>({
      query: (productId) => ({
        url: `/favorites/${productId}/toggle`,
        method: "POST",
      }),
      invalidatesTags: ["Favorites"],
    }),

    // --- Comments & Reviews ---
    getProductComments: builder.query<ProductComment[], number>({
      query: (productId) => `/products/${productId}/comments`,
      providesTags: (_res, _err, productId) => [{ type: "Comments", id: productId }],
    }),

    addComment: builder.mutation<
      unknown,
      { content: string; productId: number; parentCommentId?: number | null }
    >({
      query: (body) => ({
        url: "/comments",
        method: "POST",
        body,
      }),
      invalidatesTags: (_res, _err, { productId }) => [{ type: "Comments", id: productId }],
    }),

    editComment: builder.mutation<unknown, { commentId: number; productId: number; content: string }>(
      {
        query: ({ commentId, content }) => ({
          url: `/comments/${commentId}`,
          method: "PUT",
          body: { content },
        }),
        invalidatesTags: (_res, _err, { productId }) => [{ type: "Comments", id: productId }],
      }
    ),

    deleteComment: builder.mutation<unknown, { commentId: number; productId: number }>({
      query: ({ commentId }) => ({
        url: `/comments/${commentId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { productId }) => [{ type: "Comments", id: productId }],
    }),

    // --- Checkout & Orders ---
    getDeliveryMethods: builder.query<DeliveryMethod[], void>({
      query: () => "/orders/delivery-methods",
    }),

    createPaymentIntent: builder.mutation<
      PaymentIntentResponse,
      { basketId?: string | null; deliveryMethodId?: number | null; couponCode?: string | null }
    >({
      query: (body) => ({
        url: "/checkout/payment-intent",
        method: "POST",
        body,
      }),
    }),

    createOrder: builder.mutation<
      CreateOrderResponse,
      {
        basketId?: string | null;
        deliveryMethodId: number;
        shippingAddress: AddressDto;
        couponCode?: string | null;
      }
    >({
      query: (body) => ({
        url: "/orders",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Orders", "Basket", "Products"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(resetBasket());
        } catch {
          // stock conflict or validation error — preserve basket
        }
      },
    }),

    getMyOrders: builder.query<OrderSummary[], void>({
      query: () => "/orders",
      providesTags: ["Orders"],
    }),

    getOrderById: builder.query<OrderDetail, number>({
      query: (id) => `/orders/${id}`,
      providesTags: (_res, _err, id) => [{ type: "Orders", id }],
    }),

    // --- Chat ---
    getChatMessages: builder.query<ChatMessageDto[], string | void>({
      query: (userId) =>
        userId ? `/chat/messages?userId=${encodeURIComponent(userId)}` : "/chat/messages",
      providesTags: ["Chat"],
    }),

    getChatConversations: builder.query<ChatConversationDto[], void>({
      query: () => "/chat/conversations",
      providesTags: ["Chat"],
    }),

    // --- Admin Users & Emails ---
    getAdminUsers: builder.query<AdminUserDto[], void>({
      query: () => "/admin/users",
      providesTags: ["AdminUsers"],
    }),

    updateUserRole: builder.mutation<
      ApiMessageResponse,
      { userId: string; role: "Admin" | "Customer" }
    >({
      query: ({ userId, role }) => ({
        url: `/admin/users/${userId}/role`,
        method: "PUT",
        body: { role },
      }),
      invalidatesTags: ["AdminUsers"],
    }),

    sendAdminEmail: builder.mutation<
      { trackingId: string; status: string; to: string; subject: string },
      { to: string; subject: string; htmlBody: string }
    >({
      query: (body) => ({
        url: "/emails/send",
        method: "POST",
        body,
      }),
    }),

    subscribeNewsletter: builder.mutation<
      { trackingId: string; status: string; email: string },
      { email: string }
    >({
      query: (body) => ({
        url: "/emails/subscribe",
        method: "POST",
        body,
      }),
    }),
  }),
});

export const {
  useGetMeQuery,
  useLazyGetMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useActivateEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useChangePasswordMutation,
  useUpdateAddressMutation,
  useLogoutMutation,
  useGetCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetProductsQuery,
  useGetProductByIdQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useValidateCouponMutation,
  useGetBasketQuery,
  useUpsertBasketItemMutation,
  useClearBasketMutation,
  useGetFavoritesQuery,
  useToggleFavoriteMutation,
  useGetProductCommentsQuery,
  useAddCommentMutation,
  useEditCommentMutation,
  useDeleteCommentMutation,
  useGetDeliveryMethodsQuery,
  useCreatePaymentIntentMutation,
  useCreateOrderMutation,
  useGetMyOrdersQuery,
  useGetOrderByIdQuery,
  useGetChatMessagesQuery,
  useGetChatConversationsQuery,
  useGetAdminUsersQuery,
  useUpdateUserRoleMutation,
  useSendAdminEmailMutation,
  useSubscribeNewsletterMutation,
} = curatedApi;
