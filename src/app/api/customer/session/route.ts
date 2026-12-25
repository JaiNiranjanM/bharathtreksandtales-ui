import { NextResponse } from "next/server";
import { adminAuth, isFirebaseConfigured } from "@/lib/firebase/admin";
import { CUSTOMER_COOKIE, CUSTOMER_SESSION_MS, getCustomerSession } from "@/lib/customer/auth";
import { touchCustomer } from "@/lib/customer/store";
import { fail } from "@/lib/captain/http";
import { clientIp, rateLimited } from "@/lib/captain/rateLimit";

/** Who is signed in (used by the header). */
export async function GET() {
  const me = await getCustomerSession();
  return NextResponse.json({ customer: me ? { name: me.name, phone: me.phone } : null });
}

/** Exchanges a Firebase phone-OTP ID token for an httpOnly customer session cookie. */
export async function POST(request: Request) {
  if (!isFirebaseConfigured()) return fail("Sign-in is not available right now.", 503);
  if (rateLimited(`customer-session:${clientIp(request)}`, 20, 60 * 60 * 1000)) {
    return fail("Too many attempts. Please try again in a while.", 429);
  }
  const { idToken } = (await request.json().catch(() => ({}))) as { idToken?: string };
  if (!idToken) return fail("Missing token");

  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    if (decoded.firebase?.sign_in_provider !== "phone" || !decoded.phone_number) {
      return fail("Please sign in with your mobile number.", 403);
    }
    // Require a fresh sign-in before minting a long-lived session.
    if (Date.now() / 1000 - decoded.auth_time > 5 * 60) return fail("Please sign in again.", 401);

    const customer = await touchCustomer(decoded.uid, decoded.phone_number);
    const cookie = await adminAuth().createSessionCookie(idToken, { expiresIn: CUSTOMER_SESSION_MS });
    const res = NextResponse.json({ ok: true, name: customer.name });
    res.cookies.set(CUSTOMER_COOKIE, cookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: CUSTOMER_SESSION_MS / 1000,
    });
    return res;
  } catch {
    return fail("Invalid sign-in. Please try again.", 401);
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(CUSTOMER_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
