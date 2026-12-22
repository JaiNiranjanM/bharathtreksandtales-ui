import { requireAdminPage } from "@/lib/auth";
import { listEnquiries } from "@/lib/enquiries";
import { isFirebaseConfigured } from "@/lib/firebase/admin";
import { EnquiriesManager } from "@/components/admin/EnquiriesManager";

export const dynamic = "force-dynamic";

export default async function EnquiriesPage() {
  await requireAdminPage();
  const enquiries = isFirebaseConfigured() ? await listEnquiries().catch(() => []) : [];
  const fresh = enquiries.filter((e) => e.status === "new").length;
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-heading text-3xl font-bold">Private trip requests</h1>
      <p className="mt-1 mb-6 text-sm opacity-60">
        Requests from the Private Trips page. {fresh > 0 ? `${fresh} new.` : "Nothing new."} Call or WhatsApp them, then mark each one as contacted or closed.
      </p>
      <EnquiriesManager enquiries={enquiries} />
    </div>
  );
}
