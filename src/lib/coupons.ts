// Coupon rules shared by the admin page, the booking page and the server.
// A coupon is made in the admin panel for one person, works once, and expires 30 minutes after it is made.

export const COUPON_MINUTES = 30;

export type CouponKind = "percent" | "flat";

/** The biggest percentage an admin can give. */
export const MAX_COUPON_PERCENT = 90;

/** Rupees off `subtotal`. Never takes the price below ₹1, so there is always something to pay. */
export function couponDiscount(kind: CouponKind, value: number, subtotal: number) {
  const raw = kind === "percent" ? Math.round((subtotal * value) / 100) : Math.round(value);
  return Math.max(0, Math.min(raw, subtotal - 1));
}

/** What people type or paste: "btt-7k3m9q", "BTT 7K3M9Q" and "BTT7K3M9Q" are the same code. */
export const normalizeCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** "BTT7K3M9Q" -> "BTT-7K3M9Q" */
export const prettyCode = (code: string) =>
  code.startsWith("BTT") || code.startsWith("REF") ? `${code.slice(0, 3)}-${code.slice(3)}` : code;

export const couponLabel = (kind: CouponKind, value: number) =>
  kind === "percent" ? `${value}% off` : `₹${value.toLocaleString("en-IN")} off`;
