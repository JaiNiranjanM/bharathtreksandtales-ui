import { NextResponse } from "next/server";
import { fail } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";
import { CouponError, checkCoupon } from "@/lib/coupons-store";
import { getCustomerSession } from "@/lib/customer/auth";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { ReferralError, checkReferral, isReferralCode } from "@/lib/referrals";

/** Is this coupon usable right now, and what does it give? (Used by the Apply button; it does not use up the coupon.) */
export async function POST(request: Request) {
  if (rateLimited(`coupon-check:${clientIp(request)}`, 20, 60 * 60 * 1000)) {
    return fail("Too many tries. Please wait a while and try again.", 429);
  }
  if (!isFirebaseConfigured()) return fail("Coupons are not available right now.", 503);
  const { code } = (await request.json().catch(() => ({}))) as { code?: string };
  if (!code || typeof code !== "string" || code.length > 30) return fail("Enter a coupon code.");
  try {
    if (isReferralCode(code)) {
      const me = await getCustomerSession();
      if (!me) return fail("Please sign in to use a referral code.", 401);
      const r = await checkReferral(code, me.uid);
      return NextResponse.json({ code: r.code, kind: "flat", value: r.off, expiresAt: 0, referral: true });
    }
    const c = await checkCoupon(code);
    return NextResponse.json({ code: c.code, kind: c.kind, value: c.value, expiresAt: c.expiresAt });
  } catch (err) {
    if (err instanceof CouponError || err instanceof ReferralError) return fail(err.message, 400);
    console.error("Coupon check failed", err);
    return fail("Could not check the coupon. Please try again.", 500);
  }
}
