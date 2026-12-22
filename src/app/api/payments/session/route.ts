import { NextResponse } from "next/server";
import { fail } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { resumePayment } from "@/lib/payments/store";

/** A fresh checkout session for a booking that has not been paid yet ("Pay now" after closing the window). */
export async function POST(request: Request) {
  if (rateLimited(`pay-session:${clientIp(request)}`, 30, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }
  if (!isCashfreeConfigured()) return fail("Payments are not available right now.", 503);
  const { orderId } = (await request.json().catch(() => ({}))) as { orderId?: string };
  if (!orderId || typeof orderId !== "string" || orderId.length > 60) return fail("Missing order");

  try {
    const session = await resumePayment(orderId);
    if (!session) return fail("This payment is already complete or has expired. Please contact BTT.", 409);
    return NextResponse.json(session);
  } catch (err) {
    console.error("Payment resume failed", err);
    return fail("Could not open the payment. Please try again.", 500);
  }
}
