import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { tripsCollection } from "@/lib/trips";

/**
 * Stops waiting for a trip page that is still being written. The AI job cannot be interrupted once it is running,
 * so the trip is marked as stopped and the job drops its result when it finishes (see POST /api/admin/trips).
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const ref = tripsCollection().doc((await params).id);
  const snap = await ref.get();
  if (!snap.exists) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (snap.get("status") === "generating") {
    await ref.update({ status: "failed", error: "Stopped by you before it finished.", updatedAt: Date.now() });
  }
  return NextResponse.json({ ok: true });
}
