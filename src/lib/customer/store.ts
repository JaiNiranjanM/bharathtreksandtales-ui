import "server-only";
import { adminDb } from "../firebase/admin";

export interface CustomerDoc {
  uid: string;
  phone: string;
  name: string;
}

export interface CustomerBooking {
  ref: string;
  tripId: string;
  tripTitle: string;
  date: string;
  travellers: number;
  createdAt: number;
}

const customers = () => adminDb().collection("customers");

export async function getCustomer(uid: string): Promise<CustomerDoc | null> {
  const snap = await customers().doc(uid).get();
  if (!snap.exists) return null;
  return { uid, phone: String(snap.get("phone") ?? ""), name: String(snap.get("name") ?? "") };
}

/** Creates the customer's record on first login and keeps the phone number and last-login time current. */
export async function touchCustomer(uid: string, phone: string): Promise<CustomerDoc> {
  const ref = customers().doc(uid);
  const snap = await ref.get();
  const now = Date.now();
  if (!snap.exists) await ref.set({ phone, name: "", createdAt: now, lastLoginAt: now });
  else await ref.update({ phone, lastLoginAt: now });
  return { uid, phone, name: String(snap.get("name") ?? "") };
}

export async function saveCustomerName(uid: string, name: string) {
  await customers().doc(uid).set({ name }, { merge: true });
}

/** Remembers a booking against the signed-in customer so it shows on their account page. */
export async function addCustomerBooking(uid: string, booking: CustomerBooking) {
  await customers().doc(uid).collection("bookings").doc(booking.ref).set(booking);
}

export async function listCustomerBookings(uid: string): Promise<CustomerBooking[]> {
  const snap = await customers().doc(uid).collection("bookings").orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((d) => d.data() as CustomerBooking);
}
