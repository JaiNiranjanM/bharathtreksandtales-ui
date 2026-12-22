import { NextResponse } from "next/server";
import { fail } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { settlePayment } from "@/lib/payments/store";

/** After checkout closes: asks Cashfree whether the order is paid and records it. The browser's word is never used. */
export async function POST(request: Request) {
  if (rateLimited(`pay-verify:${clientIp(request)}`, 60, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }
  if (!isCashfreeConfigured()) return fail("Payments are not available right now.", 503);
  const { orderId } = (await request.json().catch(() => ({}))) as { orderId?: string };
  if (!orderId || typeof orderId !== "string" || orderId.length > 60) return fail("Missing order");

  try {
    const { found, paid } = await settlePayment(orderId);
    if (!found) return fail("Payment not found", 404);
    return NextResponse.json({ paid });
  } catch (err) {
    console.error("Payment verify failed", err);
    return fail("Could not check the payment. If money was taken, BTT will confirm your booking.", 500);
  }
}
