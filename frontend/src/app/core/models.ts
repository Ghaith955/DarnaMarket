export type Lang = 'fr' | 'en' | 'ar';
export type L10n = Record<Lang, string>;
export type Role = 'CLIENT' | 'FOURNISSEUR' | 'ADMIN';
export type ProductStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
/** Statuts de la fiche paiement (section 5). « Panier » n'est pas une commande. */
export type OrderStatus = 'TO_CONFIRM' | 'VALIDATED' | 'PAID' | 'EXPIRED' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED' | 'REFUNDED';
export type PaymentStatus = 'TO_COLLECT' | 'PENDING' | 'FAILED' | 'PAID' | 'REFUND_PENDING' | 'REFUNDED' | 'PARTIALLY_REFUNDED';

export interface User {
  _id: string; name: string; email: string; role: Role;
  phone?: string; address?: string; city?: string;
  isBlocked: boolean; isApproved: boolean; createdAt: string;
}
export interface Category { _id: string; slug: string; name: L10n; parent: string | null; }
export interface Review { userId: string; userName: string; rating: number; comment: string; createdAt: string; }
export interface Product {
  _id: string; sku: string; title: L10n; description: L10n; price: number; vatRate: number; brand: string;
  images: string[]; stock: number; reserved: number; available: number; category: string; vendor: string;
  status: ProductStatus; rejectionReason?: string; reviews: Review[]; createdAt: string;
}
export interface CartItem { productId: string; vendorId: string; title: L10n; price: number; image: string; quantity: number; }
export type Zone = 'GRAND_TUNIS' | 'NORD_SAHEL' | 'CENTRE_SUD' | 'ILES';
export interface Shipping { fullName: string; phone: string; street: string; city: string; zip: string; zone: Zone; }
export type PaymentMethod = 'CASH_ON_DELIVERY' | 'CARD';

export interface OrderItem {
  productId: string; vendorId: string; sku: string; title: L10n; image: string;
  price: number; vatRate: number; quantity: number; returnedQty: number;
}
export interface OrderEvent { to: OrderStatus; at: string; by: string; note?: string; }
export interface Order {
  _id: string; number: string; customerId: string; customer?: { _id: string; name: string; email?: string; phone?: string } | string;
  items: OrderItem[]; shipping: Shipping; paymentMethod: PaymentMethod;
  deliveryFee: number; totalHt: number; totalVat: number; total: number; currency: string;
  status: OrderStatus; expiresAt?: string;
  payment: { status: PaymentStatus; attempts: number; collected?: number; discrepancy?: number; refunded?: number; lastError?: string };
  calls: { at: string; result: 'CONFIRMED' | 'UNREACHABLE' | 'CANCELLED'; note?: string; by: string }[];
  history: OrderEvent[]; riskFlags: string[]; cancelReason?: string;
  documents?: { _id: string; number: string; kind: 'INVOICE' | 'CREDIT_NOTE'; total: number; createdAt: string }[];
  subtotal?: number; canOperate?: boolean; createdAt: string;
}

export interface Quote {
  deliveryFee: number; totalHt: number; totalVat: number; total: number;
  rates: { rate: number; ht: number; vat: number; ttc: number }[];
  codAllowed: boolean; codReason: 'ZONE' | 'MAX_AMOUNT' | null;
}
export interface ShopConfig {
  zones: { id: Zone; label: string; fee: number; cod: boolean }[];
  freeShippingFrom: number; codMax: number; cardExpiryMinutes: number; currency: string;
}
export interface InvoiceDoc {
  _id: string; number: string; kind: 'INVOICE' | 'CREDIT_NOTE'; orderNumber: string; reason?: string; createdAt: string;
  customer: { name: string; email: string; phone: string; address: string };
  lines: { label: string; sku?: string; quantity: number; unitTtc: number; vatRate: number; ht: number; vat: number; ttc: number }[];
  rates: { rate: number; ht: number; vat: number; ttc: number }[];
  totalHt: number; totalVat: number; total: number; currency: string;
}

export function ratingOf(p: Product): number {
  return p.reviews.length ? p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length : 0;
}

/** Message d'erreur lisible renvoyé par l'API ({ error, message }). */
export function apiMessage(e: unknown, fallback = 'Une erreur est survenue'): string {
  const err = e as { error?: { message?: string; details?: { message?: string }[] } };
  return err?.error?.details?.[0]?.message ? `${err.error.message} : ${err.error.details[0].message}` : err?.error?.message ?? fallback;
}
export const apiCode = (e: unknown): string | undefined => (e as { error?: { error?: string } })?.error?.error;
