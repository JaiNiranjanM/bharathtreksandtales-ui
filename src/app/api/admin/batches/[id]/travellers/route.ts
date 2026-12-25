import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { travellerSchema } from "@/lib/captain/schemas";
import { batchRef, getBatch, refreshTravellerCounts } from "@/lib/captain/store";
import { adminOnly, fail, zodMessage } from "@/lib/captain/http";
import { adminDb } from "@/lib/firebase/admin";
import { CancelError, cancelUnpaidBooking } from "@/lib/payments/store";
import { newConsentSecret } from "@/lib/captain/consentSign";
import { deleteTravellerFiles, travellerFileKeys } from "@/lib/captain/files";
import { saveContacts } from "@/lib/contacts";

const MAX_IMPORT = 300;

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), traveller: travellerSchema }),
  z.object({ action: z.literal("import"), rows: z.array(travellerSchema).min(1).max(MAX_IMPORT) }),
  z.object({ action: z.literal("update"), id: z.string().min(1), traveller: travellerSchema }),
  z.object({ action: z.literal("delete"), id: z.string().min(1) }),
  z.object({ action: z.literal("cancel"), id: z.string().min(1) }),
  z.object({ action: z.literal("confirm"), id: z.string().min(1) }),
  z.object({ action: z.literal("confirmAll") }),
  z.object({ action: z.literal("clearDocuments") }),
  z.object({ action: z.literal("consentLink"), id: z.string().min(1) }),
]);

/** Fields every traveller needs that the form does not collect: how they were added and that BTT vouches for them. */
const addedByBtt = (source: "admin" | "csv") => ({
  source,
  status: "confirmed" as const,
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  submissionId: "",
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { id } = await params;
  if (!(await getBatch(id))) return fail("Batch not found", 404);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const body = parsed.data;
  const col = batchRef(id).collection("travellers");
  const now = Date.now();

  switch (body.action) {
    case "add":
      await col.add({ ...body.traveller, ...addedByBtt("admin"), createdAt: now });
      await refreshTravellerCounts(id);
      await saveContacts([body.traveller], (await getBatch(id))?.tripTitle ?? "", "admin");
      return NextResponse.json({ ok: true });
    case "import": {
      const batch = adminDb().batch();
      body.rows.forEach((row) => batch.set(col.doc(), { ...row, ...addedByBtt("csv"), createdAt: now }));
      await batch.commit();
      await refreshTravellerCounts(id);
      await saveContacts(body.rows, (await getBatch(id))?.tripTitle ?? "", "csv");
      return NextResponse.json({ ok: true, imported: body.rows.length });
    }
    case "update":
      await col.doc(body.id).set({ ...body.traveller }, { merge: true });
      return NextResponse.json({ ok: true });
    case "delete": {
      const doomed = await col.doc(body.id).get();
      await col.doc(body.id).delete();
      await refreshTravellerCounts(id);
      if (doomed.exists) await deleteTravellerFiles(travellerFileKeys([doomed.data() ?? {}]));
      return NextResponse.json({ ok: true });
    }
    case "clearDocuments": {
      // After a trip the ID proofs and photos are not needed. Payment proofs and contact details are kept.
      const all = await col.get();
      const keys = travellerFileKeys(all.docs.map((d) => d.data()), ["idProofKey", "photoKey"]);
      await deleteTravellerFiles(keys);
      const writes = adminDb().batch();
      all.docs.forEach((d) => {
        if (d.get("idProofKey") || d.get("photoKey")) writes.update(d.ref, { idProofKey: FieldValue.delete(), photoKey: FieldValue.delete() });
      });
      await writes.commit();
      return NextResponse.json({ ok: true, cleared: keys.length });
    }
    case "cancel":
      try {
        return NextResponse.json({ ok: true, ...(await cancelUnpaidBooking(id, body.id)) });
      } catch (err) {
        if (err instanceof CancelError) return fail(err.message, 409);
        console.error("Cancel booking failed", err);
        return fail("Could not cancel the booking. Please try again.", 500);
      }
    case "consentLink": {
      const snap = await col.doc(body.id).get();
      if (!snap.exists) return fail("Traveller not found", 404);
      const sub = snap.get("submissionId") as string | undefined;
      const signed = Boolean(snap.get("consentId")) || (sub ? (await batchRef(id).collection("consents").doc(sub).get()).exists : false);
      if (signed) return fail("This traveller has already signed a consent.", 409);
      // Keep the same link if one was already made, so sending it twice never breaks the first.
      const secret = (snap.get("consentSecret") as string | undefined) ?? newConsentSecret();
      if (!snap.get("consentSecret")) await col.doc(body.id).update({ consentSecret: secret });
      return NextResponse.json({ ok: true, path: `/consent/${id}/${body.id}/${secret}` });
    }
    case "confirm":
      await col.doc(body.id).update({ status: "confirmed" });
      await refreshTravellerCounts(id);
      return NextResponse.json({ ok: true });
    case "confirmAll": {
      const pending = await col.where("status", "==", "pending").get();
      const writes = adminDb().batch();
      pending.docs.forEach((d) => writes.update(d.ref, { status: "confirmed" }));
      await writes.commit();
      await refreshTravellerCounts(id);
      return NextResponse.json({ ok: true, confirmed: pending.size });
    }
  }
}
