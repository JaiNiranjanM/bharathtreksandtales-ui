import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAuth, isFirebaseConfigured } from "../firebase/admin";
import { getCustomer } from "./store";

export const CUSTOMER_COOKIE = "btt_customer_session";
export const CUSTOMER_SESSION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface CustomerSession {
  uid: string;
  phone: string;
  name: string;
}

/** The signed-in customer, or null. Only accounts that signed in with a phone OTP count as customers. */
export async function getCustomerSession(): Promise<CustomerSession | null> {
  if (!isFirebaseConfigured()) return null;
  const cookie = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    if (decoded.firebase?.sign_in_provider !== "phone" || !decoded.phone_number) return null;
    const customer = await getCustomer(decoded.uid);
    return { uid: decoded.uid, phone: decoded.phone_number, name: customer?.name ?? "" };
  } catch {
    return null;
  }
}

export async function requireCustomerPage() {
  const session = await getCustomerSession();
  if (!session) redirect("/login?next=/account");
  return session;
}

/** Only allows redirects to pages on this site. */
export const safeNext = (next: string | undefined | null) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/account";
