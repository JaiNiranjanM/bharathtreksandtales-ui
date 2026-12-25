import { requireAdminPage } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { listReviewsForAdmin } from "@/lib/reviews";
import { ReviewsManager } from "@/components/admin/ReviewsManager";

export const dynamic = "force-dynamic";

export default async function ReviewsPage() {
  await requireAdminPage();
  const reviews = isFirebaseConfigured() ? await listReviewsForAdmin().catch(() => []) : [];
  const waiting = reviews.filter((r) => r.status === "pending").length;
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-heading text-3xl font-bold">Reviews</h1>
      <p className="mt-1 mb-6 text-sm opacity-60">
        Travellers can review a trip after it has taken place. A review only appears on the trip page once you approve it.{" "}
        {waiting > 0 ? `${waiting} waiting.` : ""}
      </p>
      <ReviewsManager reviews={reviews} />
    </div>
  );
}
