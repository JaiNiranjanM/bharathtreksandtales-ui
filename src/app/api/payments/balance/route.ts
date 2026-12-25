import { NextResponse } from "next/server";
import { fail } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { getCustomerSession } from "@/lib/customer/auth";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { BalanceError, startBalancePayment } from "@/lib/payments/store";

/** Opens the payment for the balance left after an advance. Only the customer who booked can do this. */
export async function POST(request: Request) {
  if (rateLimited(`pay-balance:${clientIp(request)}`, 20, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }
  if (!isCashfreeConfigured()) return fail("Payments are not available right now.", 503);
  const { ref, phone } = (await request.json().catch(() => ({}))) as { ref?: string; phone?: string };
  if (!ref || typeof ref !== "string" || ref.length > 20) return fail("Missing booking reference");

  let customerUid: string | null = null;
  try {
    customerUid = (await getCustomerSession())?.uid ?? null;
  } catch {
    /* not signed in: the phone number is used instead */
  }

  try {
    const session = await startBalancePayment({
      ref: ref.trim().toUpperCase(),
      customerUid,
      phone: typeof phone === "string" ? phone.slice(0, 20) : undefined,
    });
    return NextResponse.json(session);
  } catch (err) {
    if (err instanceof BalanceError) return fail(err.message, 409);
    console.error("Balance payment failed", err);
    return fail("Could not open the payment. Please try again.", 500);
  }
}
