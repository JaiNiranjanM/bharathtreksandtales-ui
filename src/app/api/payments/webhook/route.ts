import { NextResponse } from "next/server";
import { isValidWebhook } from "@/lib/payments/cashfree";
import { settlePayment } from "@/lib/payments/store";

/**
 * Cashfree tells us about a payment even if the customer closed the browser straight after paying.
 * The signature proves it came from Cashfree, and the order is then re-read from Cashfree before anything is recorded.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!isValidWebhook(raw, request.headers.get("x-webhook-signature"), request.headers.get("x-webhook-timestamp"))) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }
  let orderId = "";
  try {
    orderId = String(JSON.parse(raw)?.data?.order?.order_id ?? "");
  } catch {
    return NextResponse.json({ ok: true });
  }
  if (orderId.startsWith("btt_")) {
    try {
      await settlePayment(orderId);
    } catch (err) {
      console.error("Webhook settle failed", err);
      return NextResponse.json({ error: "Try again" }, { status: 500 }); // Cashfree retries
    }
  }
  return NextResponse.json({ ok: true });
}
