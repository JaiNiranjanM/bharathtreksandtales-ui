import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { adminDb } from "./firebase/admin";
import { TRIPS_TAG } from "./trips";

export const REVIEWS_TAG = "reviews";

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface ReviewDoc {
  id: string;
  tripId: string;
  tripTitle: string;
  /** Booking reference. A booking can be reviewed once. */
  ref: string;
  customerUid: string;
  /** First name and last initial only, so a review never shows a full name. */
  authorName: string;
  rating: number;
  text: string;
  status: ReviewStatus;
  /** The trip date the reviewer travelled on. */
  tripDate: string;
  createdAt: number;
}

const reviews = () => adminDb().collection("reviews");

export class ReviewError extends Error {}

/** "Priya Raman" -> "Priya R." */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BTT traveller";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/**
 * Saves a review from a customer for a past booking of theirs. It waits for admin approval before anyone sees it.
 * The booking must be the customer's own, not cancelled, and its date must have passed.
 */
export async function createReview(input: {
  uid: string;
  name: string;
  ref: string;
  rating: number;
  text: string;
  today: string;
}): Promise<void> {
  const bookingSnap = await adminDb().collection("customers").doc(input.uid).collection("bookings").doc(input.ref).get();
  if (!bookingSnap.exists) throw new ReviewError("We could not find that booking on your account.");
  const b = bookingSnap.data() as { tripId: string; tripTitle: string; date: string; cancelled?: boolean };
  if (b.cancelled) throw new ReviewError("This booking was cancelled, so it cannot be reviewed.");
  if (!(b.date < input.today)) throw new ReviewError("You can review a trip after it has taken place.");

  const id = `${input.uid}_${input.ref}`;
  const doc: Omit<ReviewDoc, "id"> = {
    tripId: b.tripId,
    tripTitle: b.tripTitle,
    ref: input.ref,
    customerUid: input.uid,
    authorName: shortName(input.name),
    rating: input.rating,
    text: input.text,
    status: "pending",
    tripDate: b.date,
    createdAt: Date.now(),
  };
  try {
    await reviews().doc(id).create(doc);
  } catch (err) {
    if ((err as { code?: number }).code === 6) throw new ReviewError("You have already reviewed this trip.");
    throw err;
  }
}

/** The review a customer already left for each of their bookings, keyed by booking ref. */
export async function reviewsByCustomer(uid: string): Promise<Record<string, ReviewStatus>> {
  const snap = await reviews().where("customerUid", "==", uid).get();
  return Object.fromEntries(snap.docs.map((d) => [String(d.get("ref")), d.get("status") as ReviewStatus]));
}

async function fetchApproved(tripId: string): Promise<ReviewDoc[]> {
  try {
    const snap = await reviews().where("tripId", "==", tripId).where("status", "==", "approved").get();
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<ReviewDoc, "id">), id: d.id }))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30);
  } catch (err) {
    console.error("Could not load reviews", err);
    return [];
  }
}

/** Approved reviews for a trip page. Cached; the cache is cleared when a review is approved or removed. */
export const getApprovedReviews = unstable_cache(fetchApproved, ["approved-reviews"], {
  tags: [REVIEWS_TAG],
  revalidate: 600,
});

export async function listReviewsForAdmin(): Promise<ReviewDoc[]> {
  const snap = await reviews().orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => ({ ...(d.data() as Omit<ReviewDoc, "id">), id: d.id }));
}

/** Works out a trip's average rating and review count from its approved reviews and saves them on the trip. */
async function refreshTripRating(tripId: string) {
  const snap = await reviews().where("tripId", "==", tripId).where("status", "==", "approved").get();
  const ratings = snap.docs.map((d) => Number(d.get("rating")) || 0).filter((n) => n > 0);
  const avg = ratings.length ? Math.round((ratings.reduce((n, r) => n + r, 0) / ratings.length) * 10) / 10 : 0;
  const tripRef = adminDb().collection("trips").doc(tripId);
  // Sample trips are not in the database; nothing to update for them.
  if ((await tripRef.get()).exists) await tripRef.update({ rating: avg, reviewCount: ratings.length });
}

export async function setReviewStatus(id: string, status: ReviewStatus) {
  const ref = reviews().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ReviewError("Review not found");
  await ref.update({ status });
  await refreshTripRating(String(snap.get("tripId")));
  revalidateTag(REVIEWS_TAG);
  revalidateTag(TRIPS_TAG);
}

export async function deleteReview(id: string) {
  const ref = reviews().doc(id);
  const snap = await ref.get();
  if (!snap.exists) return;
  await ref.delete();
  await refreshTripRating(String(snap.get("tripId")));
  revalidateTag(REVIEWS_TAG);
  revalidateTag(TRIPS_TAG);
}
