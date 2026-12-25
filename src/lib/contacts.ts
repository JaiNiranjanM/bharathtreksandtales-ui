import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase/admin";

/**
 * BTT's permanent list of people who have joined or enquired, kept for future trips and event updates.
 * It survives cancelled bookings and deleted travellers. Keyed by the last 10 digits of the phone number.
 */
export interface ContactInput {
  name: string;
  phone: string;
  email?: string;
}

export async function saveContacts(people: ContactInput[], trip: string, source: string) {
  const seen = new Set<string>();
  const db = adminDb();
  const writes: Promise<unknown>[] = [];
  for (const p of people) {
    const phone = p.phone.replace(/\D/g, "").slice(-10);
    if (phone.length < 10 || seen.has(phone)) continue;
    seen.add(phone);
    const ref = db.collection("contacts").doc(phone);
    writes.push(
      ref.get().then((snap) =>
        ref.set(
          {
            name: p.name,
            phone,
            ...(p.email ? { email: p.email } : {}),
            lastTrip: trip,
            lastSource: source,
            lastSeenAt: Date.now(),
            registrations: FieldValue.increment(1),
            ...(snap.exists ? {} : { firstSeenAt: Date.now() }),
          },
          { merge: true }
        )
      )
    );
  }
  // A contact list problem must never fail a booking.
  await Promise.allSettled(writes);
}
