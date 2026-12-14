export interface AddressDto {
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  userName: string;
  displayName: string;
  roles: string[];
  address?: AddressDto | null;
}

export interface AuthResponse {
  isAuthenticated: boolean;
  message: string;
  token?: string | null;
  refreshToken?: string | null;
  refreshTokenExpiration?: string | null;
}

export interface AdminUserDto {
  id: string;
  userName: string;
  displayName: string;
  email: string;
  emailConfirmed: boolean;
  roles: string[];
  ordersCount: number;
  favoritesCount: number;
}

export interface CategoryDto {
  id: number;
  name: string;
  description: string;
}

export interface ProductItem {
  id: number;
  name: string;
  description: string;
  brand: string;
  material: string;
  newPrice: number;
  oldPrice: number;
  stockQuantity: number;
  colors: string[];
  sizes: string[];
  couponCode?: string | null;
  couponDiscountPercent: number;
  categoryId: number;
  categoryName: string;
  photos: string[];
}

export interface PagedProducts {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  data: ProductItem[];
}

export interface ProductQueryParams {
  search?: string;
  categoryId?: number;
  brand?: string;
  inStockOnly?: boolean;
  sort?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface CouponValidationResponse {
  valid: boolean;
  code: string;
  discountPercent: number;
  applicableProductIds: number[];
  message: string;
}

export interface BasketItem {
  productId: number;
  name: string;
  price: number;
  pictureUrl: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
}

export interface CustomerBasket {
  id: string;
  paymentIntentId?: string | null;
  clientSecret?: string | null;
  items: BasketItem[];
}

export interface UpsertBasketItemRequest {
  productId?: number;
  productName?: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
  increment?: boolean;
}

export interface FavoriteItem {
  productId: number;
  name: string;
  brand: string;
  newPrice: number;
  oldPrice: number;
  stockQuantity: number;
  categoryName: string;
  pictureUrl: string;
  favoritedAt: string;
}

export interface DeliveryMethod {
  id: number;
  name: string;
  description: string;
  price: number;
  deliveryTime: string;
}

export interface OrderItemDto {
  productId: number;
  productName: string;
  pictureUrl: string;
  color?: string | null;
  size?: string | null;
  price: number;
  quantity: number;
}

export interface OrderSummary {
  id: number;
  orderDate: string;
  status: string;
  deliveryMethod: string;
  subtotal: number;
  shippingPrice: number;
  total: number;
  items: OrderItemDto[];
}

export interface OrderDetail extends OrderSummary {
  buyerEmail: string;
  shippingAddress: AddressDto;
}

export interface CreateOrderResponse {
  id: number;
  buyerEmail: string;
  status: string;
  subtotal: number;
  shippingPrice: number;
  total: number;
  orderDate: string;
  emailTrackingId?: string | null;
}

export interface PaymentIntentResponse {
  basketId: string;
  paymentIntentId: string;
  clientSecret: string;
  amountInCents: number;
  discountTotal?: number;
}

export interface CommentReply {
  id: number;
  content: string;
  userId: string;
  userDisplayName: string;
  createdAt: string;
}

export interface ProductComment {
  id: number;
  content: string;
  productId: number;
  userId: string;
  userDisplayName: string;
  createdAt: string;
  replies: CommentReply[];
}

export interface ChatMessageDto {
  id: number;
  conversationUserId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  content: string;
  sentAt: string;
  isRead: boolean;
}

export interface ChatConversationDto {
  userId: string;
  displayName: string;
  email: string;
  lastMessage: string;
  lastSentAt: string;
  unreadCount: number;
}

export interface EmailStatusEvent {
  jobId: string;
  to: string;
  subject: string;
  status: string;
  message?: string | null;
  timestampUtc: string;
}

export interface ApiMessageResponse {
  statusCode: number;
  message: string;
}

export interface ActivateEmailResponse extends ApiMessageResponse {
  token?: string | null;
  refreshToken?: string | null;
  refreshTokenExpiration?: string | null;
}
