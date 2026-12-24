import type { Timestamp } from 'firebase/firestore';

export const ADMIN_BOOTSTRAP_EMAIL = 'rsairohit2008@gmail.com';

export const MARKETPLACE_CATEGORIES = [
  'Apparel & Handloom',
  'Home & Living',
  'Electronics & Audio',
  'Leather & Carry',
  'Gourmet & Pantry',
  'Wellness & Care',
] as const;

export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';
export type PaymentStatus = 'paid' | 'pending_cod' | 'sandbox_paid' | 'refunded';
export type OrderStatus = 'placed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
export type FulfillmentStatus =
  | 'placed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned'
  | 'refunded';
export type SellerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type PayoutStatus = 'requested' | 'approved' | 'paid' | 'rejected';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  role: 'customer';
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface IndianAddress {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  label: 'Home' | 'Work' | 'Other';
  createdAt: Timestamp;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  sellerId: string;
  sellerName: string;
  sellerState: string;
  title: string;
  priceInr: number;
  gstRate: number;
  hsnCode: string;
  imageUrl: string;
  quantity: number;
  updatedAt?: Timestamp;
}

export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  title: string;
  priceInr: number;
  sellerName: string;
  imageUrl: string;
  createdAt?: Timestamp;
}

export interface Seller {
  id: string;
  ownerId: string;
  businessName: string;
  tagline: string;
  city: string;
  state: string;
  pincode: string;
  category: MarketplaceCategory;
  gstVerified: boolean;
  status: SellerStatus;
  commissionRate: number;
  rating: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SellerCompliance {
  sellerId: string;
  ownerId: string;
  email: string;
  phone: string;
  gstin: string;
  pan: string;
  upiId: string;
  bankAccountLast4: string;
  businessAddress: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Product {
  id: string;
  sellerId: string;
  ownerId: string;
  sellerName: string;
  sellerState: string;
  title: string;
  description: string;
  category: MarketplaceCategory;
  priceInr: number;
  mrpInr: number;
  gstRate: number;
  hsnCode: string;
  stock: number;
  sku: string;
  imageUrl: string;
  accentTone: string;
  status: 'active' | 'draft' | 'paused';
  rating: number;
  reviewCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string;
  orderStatus: OrderStatus;
  subtotalInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  gstTotalInr: number;
  shippingInr: number;
  totalInr: number;
  platformCommissionInr: number;
  sellerPayoutTotalInr: number;
  itemCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderShippingPrivate {
  orderId: string;
  buyerId: string;
  fullName: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  createdAt?: Timestamp;
}

export interface OrderItem {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  productId: string;
  title: string;
  imageUrl: string;
  hsnCode: string;
  quantity: number;
  unitPriceInr: number;
  subtotalInr: number;
  gstRate: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  gstInr: number;
  commissionRate: number;
  commissionInr: number;
  sellerNetInr: number;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  paymentMethod: PaymentMethod;
  fulfillmentStatus: FulfillmentStatus;
  courier: string;
  trackingId: string;
  returnReason: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PayoutRecord {
  id: string;
  sellerId: string;
  sellerOwnerId: string;
  sellerName: string;
  amountInr: number;
  destinationMasked: string;
  status: PayoutStatus;
  referenceId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlatformSettings {
  defaultCommissionRate: number;
  freeShippingThresholdInr: number;
  flatShippingInr: number;
  supportEmail: string;
  updatedAt?: Timestamp;
}

export interface CheckoutQuote {
  subtotalInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  gstTotalInr: number;
  shippingInr: number;
  totalInr: number;
  platformCommissionInr: number;
  sellerPayoutTotalInr: number;
  freeShippingApplied: boolean;
  lineQuotes: Array<{
    productId: string;
    sellerId: string;
    intraState: boolean;
    subtotalInr: number;
    gstRate: number;
    gstInr: number;
    cgstInr: number;
    sgstInr: number;
    igstInr: number;
    commissionRate: number;
    commissionInr: number;
    sellerNetInr: number;
  }>;
}

export type AppRoute = 'shop' | 'sellers' | 'orders' | 'seller-hub' | 'admin';

export const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const PHONE_REGEX = /^[0-9+\-\s]{10,15}$/;
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
