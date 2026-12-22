import "server-only";
import { randomInt } from "crypto";
import { adminDb } from "./firebase/admin";
import { COUPON_MINUTES, normalizeCode, type CouponKind } from "./coupons";

export interface CouponDoc {
  /** Stored without the dash, e.g. BTT7K3M9Q. */
  code: string;
  kind: CouponKind;
  value: number;
  /** Who it is for, so BTT remembers (e.g. "Ravi, Chennai batch"). */
  note: string;
  createdAt: number;
  expiresAt: number;
  usedAt: number | null;
  usedBy: string;
}

/** A problem with a coupon that is safe to show to the customer. */
export class CouponError extends Error {}

const coupons = () => adminDb().collection("coupons");

// No 0/O or 1/I/L, so a code read out over the phone is not misheard.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const newCode = () => "BTT" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export async function createCoupon(input: { kind: CouponKind; value: number; note: string }): Promise<CouponDoc> {
  const now = Date.now();
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc: CouponDoc = {
      code: newCode(),
      kind: input.kind,
      value: input.value,
      note: input.note,
      createdAt: now,
      expiresAt: now + COUPON_MINUTES * 60 * 1000,
      usedAt: null,
      usedBy: "",
    };
    try {
      await coupons().doc(doc.code).create(doc);
      return doc;
    } catch (err) {
      if ((err as { code?: number }).code !== 6) throw err; // 6 = that code already exists: draw another
    }
  }
  throw new Error("Could not make a unique coupon code");
}

export async function listCoupons(): Promise<CouponDoc[]> {
  const snap = await coupons().orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((d) => d.data() as CouponDoc);
}

export async function revokeCoupon(code: string) {
  await coupons().doc(normalizeCode(code)).delete();
}

function problem(doc: CouponDoc | null, now: number) {
  if (!doc) return "That coupon code is not valid.";
  if (doc.usedAt) return "This coupon has already been used.";
  if (now > doc.expiresAt) return "This coupon has expired. Please ask BTT for a new one.";
  return null;
}

/** Looks at a coupon without using it. Throws CouponError when it cannot be used. */
export async function checkCoupon(input: string): Promise<CouponDoc> {
  const code = normalizeCode(input);
  const snap = code ? await coupons().doc(code).get() : null;
  const doc = snap?.exists ? (snap.data() as CouponDoc) : null;
  const bad = problem(doc, Date.now());
  if (bad || !doc) throw new CouponError(bad ?? "That coupon code is not valid.");
  return doc;
}

/** Uses the coupon. In one transaction, so two people cannot both use the same code. */
export async function redeemCoupon(input: string, usedBy: string): Promise<CouponDoc> {
  const ref = coupons().doc(normalizeCode(input) || "none");
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const doc = snap.exists ? (snap.data() as CouponDoc) : null;
    const bad = problem(doc, Date.now());
    if (bad || !doc) throw new CouponError(bad ?? "That coupon code is not valid.");
    tx.update(ref, { usedAt: Date.now(), usedBy });
    return { ...doc, usedAt: Date.now(), usedBy };
  });
}

/** Gives the coupon back (the booking it was used for did not go through). */
export async function releaseCoupon(code: string) {
  await coupons().doc(normalizeCode(code)).update({ usedAt: null, usedBy: "" }).catch(() => {});
}
