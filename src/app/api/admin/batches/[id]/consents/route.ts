import { adminOnly, fail } from "@/lib/captain/http";
import { buildConsentPdf, type ConsentPdfEntry } from "@/lib/captain/consentPdf";
import type { ConsentDoc } from "@/lib/captain/core";
import { batchRef, getBatch, listTravellers } from "@/lib/captain/store";
import { consentKeyOf, prettyDate } from "@/lib/captain/core";

/**
 * The signed consent as a PDF, for the admin only.
 *  ?traveller=ID  one traveller's consent
 *  (no query)     every signed consent on the batch, one after another
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { id } = await params;
  const batch = await getBatch(id);
  if (!batch) return fail("Batch not found", 404);

  const [travellers, snap] = await Promise.all([listTravellers(id), batchRef(id).collection("consents").get()]);
  const consents = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() } as ConsentDoc]));
  const trip = { title: batch.tripTitle, startDate: prettyDate(batch.startDate), endDate: prettyDate(batch.endDate) };

  const onlyId = new URL(request.url).searchParams.get("traveller");
  let entries: ConsentPdfEntry[];
  let filename: string;

  if (onlyId) {
    const t = travellers.find((x) => x.id === onlyId);
    const consent = t && consents.get(consentKeyOf(t));
    if (!t || !consent) return fail("No signed consent on file for this traveller.", 404);
    entries = [{ consent, trip, people: [t] }];
    filename = `consent-${t.name}`;
  } else {
    // One page-set per registration, listing everyone it covers.
    entries = [...consents.values()]
      .sort((a, b) => a.signedAt - b.signedAt)
      .map((consent) => ({ consent, trip, people: travellers.filter((t) => consentKeyOf(t) === consent.id) }))
      .filter((e) => e.people.length > 0);
    if (entries.length === 0) return fail("No signed consents on this batch yet.", 404);
    filename = `consents-${batch.tripTitle}-${batch.startDate}`;
  }

  const bytes = await buildConsentPdf(entries);
  const safe = filename.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 80);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${safe}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
