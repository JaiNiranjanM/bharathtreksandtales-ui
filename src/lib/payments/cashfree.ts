import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

// Cashfree Payments (PG), server side. We call Cashfree's REST API directly, with no SDK.
//   CASHFREE_APP_ID      the "x-client-id"
//   CASHFREE_SECRET_KEY  the "x-client-secret" (also signs webhooks)
//   CASHFREE_ENV         "sandbox" (default) or "production"
//
// Flow: create an order, get a payment_session_id, the browser opens Cashfree's checkout with it, then the server
// asks Cashfree for the order's status. The server is the source of truth; the browser can never claim "paid".

export const CASHFREE_MODE: "sandbox" | "production" =
  (process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production" ? "production" : "sandbox";

const BASE = CASHFREE_MODE === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
const API_VERSION = "2023-08-01";

export const isCashfreeConfigured = () => Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);

function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-api-version": API_VERSION,
    "x-client-id": process.env.CASHFREE_APP_ID ?? "",
    "x-client-secret": process.env.CASHFREE_SECRET_KEY ?? "",
  };
}

const errorText = (body: unknown, fallback: string) => {
  const b = body as { message?: string } | null;
  return b?.message || fallback;
};

/** Creates an order for `amount` rupees and returns the session the browser needs to open checkout. */
export async function createCashfreeOrder(opts: {
  orderId: string;
  amount: number;
  note: string;
  customer: { id: string; phone: string; name: string; email: string };
}): Promise<{ paymentSessionId: string }> {
  const res = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: { ...headers(), "x-idempotency-key": opts.orderId },
    body: JSON.stringify({
      order_id: opts.orderId,
      order_amount: Number(opts.amount.toFixed(2)),
      order_currency: "INR",
      order_note: opts.note.slice(0, 200),
      customer_details: {
        customer_id: opts.customer.id,
        customer_phone: opts.customer.phone,
        customer_name: opts.customer.name,
        ...(opts.customer.email ? { customer_email: opts.customer.email } : {}),
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.payment_session_id) {
    throw new Error(`Cashfree order failed (${res.status}): ${errorText(data, "unknown error")}`);
  }
  return { paymentSessionId: String(data.payment_session_id) };
}

export interface CashfreeOrder {
  status: string; // PAID, ACTIVE, EXPIRED, TERMINATED ...
  amount: number; // rupees
  paymentSessionId: string;
}

/** The order as Cashfree sees it, or null when it cannot be read right now. */
export async function getCashfreeOrder(orderId: string): Promise<CashfreeOrder | null> {
  try {
    const res = await fetch(`${BASE}/orders/${encodeURIComponent(orderId)}`, {
      headers: headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const order = await res.json();
    return {
      status: String(order?.order_status ?? ""),
      amount: Number(order?.order_amount) || 0,
      paymentSessionId: String(order?.payment_session_id ?? ""),
    };
  } catch {
    return null;
  }
}

/** Closes an unpaid order so it can no longer be paid. Returns false if Cashfree would not close it. */
export async function terminateCashfreeOrder(orderId: string): Promise<boolean> {
  try {
    const res = await fetch(`${BASE}/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: headers(),
      body: JSON.stringify({ order_status: "TERMINATED" }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Cashfree's id for the successful payment on an order (for our records). */
export async function getCashfreePaymentId(orderId: string): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/orders/${encodeURIComponent(orderId)}/payments`, {
      headers: headers(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const payments = (await res.json()) as { payment_status?: string; cf_payment_id?: string | number }[];
    const ok = Array.isArray(payments) ? payments.find((p) => p.payment_status === "SUCCESS") : null;
    return ok?.cf_payment_id != null ? String(ok.cf_payment_id) : null;
  } catch {
    return null;
  }
}

/** True when a webhook really came from Cashfree: signature = base64(HMAC-SHA256(secret, timestamp + body)). */
export function isValidWebhook(rawBody: string, signature: string | null, timestamp: string | null) {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret || !signature || !timestamp) return false;
  const expected = createHmac("sha256", secret).update(timestamp + rawBody).digest();
  let given: Buffer;
  try {
    given = Buffer.from(signature, "base64");
  } catch {
    return false;
  }
  return given.length === expected.length && timingSafeEqual(given, expected);
}
