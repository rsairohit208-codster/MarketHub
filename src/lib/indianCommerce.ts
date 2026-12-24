import type { FulfillmentStatus, PaymentMethod, PayoutStatus, SellerStatus } from '../types/marketplace';

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInr(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return showDecimals ? inrFormatter.format(safe) : inrWholeFormatter.format(Math.round(safe));
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear().toString().slice(-2);
  const num = Math.floor(100000 + Math.random() * 900000);
  return `MH${year}-${num}`;
}

export function discountPercent(priceInr: number, mrpInr: number): number {
  if (!mrpInr || mrpInr <= priceInr) return 0;
  return Math.round(((mrpInr - priceInr) / mrpInr) * 100);
}

export function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Debit / Credit Card';
    case 'netbanking':
      return 'Net Banking';
    case 'cod':
      return 'Cash on Delivery';
  }
}

export function fulfillmentStatusMeta(status: FulfillmentStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'placed':
      return { label: 'Order Placed', colorClass: 'text-slate-700' };
    case 'packed':
      return { label: 'Packed', colorClass: 'text-amber-700' };
    case 'shipped':
      return { label: 'Shipped', colorClass: 'text-blue-700' };
    case 'delivered':
      return { label: 'Delivered', colorClass: 'text-emerald-700' };
    case 'cancelled':
      return { label: 'Cancelled', colorClass: 'text-red-700' };
    case 'return_requested':
      return { label: 'Return Requested', colorClass: 'text-amber-700' };
    case 'returned':
      return { label: 'Returned', colorClass: 'text-slate-700' };
    case 'refunded':
      return { label: 'Refunded', colorClass: 'text-emerald-700' };
  }
}

export function sellerStatusMeta(status: SellerStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'approved':
      return { label: 'Verified', colorClass: 'text-emerald-700' };
    case 'pending':
      return { label: 'Pending Review', colorClass: 'text-amber-700' };
    case 'rejected':
      return { label: 'Rejected', colorClass: 'text-red-700' };
    case 'suspended':
      return { label: 'Suspended', colorClass: 'text-red-700' };
  }
}

export function payoutStatusMeta(status: PayoutStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'requested':
      return { label: 'Requested', colorClass: 'text-amber-700' };
    case 'approved':
      return { label: 'Approved', colorClass: 'text-blue-700' };
    case 'paid':
      return { label: 'Paid', colorClass: 'text-emerald-700' };
    case 'rejected':
      return { label: 'Rejected', colorClass: 'text-red-700' };
  }
}
