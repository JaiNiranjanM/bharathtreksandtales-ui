import { NextResponse } from "next/server";
import { z } from "zod";
import { bookingSchema, planNoteSchema } from "@/lib/captain/schemas";
import { batchRef, getBatch } from "@/lib/captain/store";
import { adminOnly, fail, zodMessage } from "@/lib/captain/http";

/** BTT's own planning records for a trip: advances paid to vendors, quotations and enquiry notes. Admin only. */
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("addBooking"), booking: bookingSchema }),
  z.object({ action: z.literal("updateBooking"), id: z.string().min(1), booking: bookingSchema }),
  z.object({ action: z.literal("deleteBooking"), id: z.string().min(1) }),
  z.object({ action: z.literal("addNote"), note: planNoteSchema }),
  z.object({ action: z.literal("updateNote"), id: z.string().min(1), note: planNoteSchema }),
  z.object({ action: z.literal("deleteNote"), id: z.string().min(1) }),
]);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await adminOnly();
  if (denied) return denied;
  const { id } = await params;
  if (!(await getBatch(id))) return fail("Batch not found", 404);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const body = parsed.data;
  const ref = batchRef(id);
  const now = Date.now();

  switch (body.action) {
    case "addBooking":
      await ref.collection("bookings").add({ ...body.booking, createdAt: now });
      break;
    case "updateBooking":
      await ref.collection("bookings").doc(body.id).set({ ...body.booking }, { merge: true });
      break;
    case "deleteBooking":
      await ref.collection("bookings").doc(body.id).delete();
      break;
    case "addNote":
      await ref.collection("planNotes").add({ ...body.note, createdAt: now });
      break;
    case "updateNote":
      await ref.collection("planNotes").doc(body.id).set({ ...body.note }, { merge: true });
      break;
    case "deleteNote":
      await ref.collection("planNotes").doc(body.id).delete();
      break;
  }
  return NextResponse.json({ ok: true });
}
