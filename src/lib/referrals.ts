import "server-only";
import { randomInt } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebase/admin";
import { listCustomerBookings } from "./customer/store";

/** A friend who books with someone's code gets this much off their first trip. */
export const REFERRAL_NEW_OFF = 100;
/** The person who shared the code earns this much credit each time a friend books. */
export const REFERRAL_REWARD = 50;

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** Referral codes start with REF so they can share the coupon box with admin coupons (which start with BTT). */
export const isReferralCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, "").startsWith("REF");
const clean = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const prettyReferral = (code: string) => (code.startsWith("REF") ? `REF-${code.slice(3)}` : code);

export class ReferralError extends Error {}

const customers = () => adminDb().collection("customers");
const codes = () => adminDb().collection("referralCodes");

/** The customer's own code, made the first time it is needed. */
export async function ensureReferralCode(uid: string): Promise<string> {
  const snap = await customers().doc(uid).get();
  const existing = snap.get("referralCode");
  if (typeof existing === "string" && existing) return existing;
  for (let i = 0; i < 10; i++) {
    const code = "REF" + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    try {
      await codes().doc(code).create({ uid, createdAt: Date.now() });
    } catch (err) {
      if ((err as { code?: number }).code === 6) continue; // taken, try another
      throw err;
    }
    await customers().doc(uid).set({ referralCode: code }, { merge: true });
    return code;
  }
  throw new Error("Could not make a referral code");
}

/** Referral credit lasts this long from the day it is earned. */
export const CREDIT_VALID_MS = 365 * 24 * 60 * 60 * 1000;

/** Each reward is its own entry with its own expiry, kept under the customer. */
const creditsOf = (uid: string) => customers().doc(uid).collection("credits");

export interface CreditPart {
  id: string;
  amount: number;
}

export interface ReferralInfo {
  code: string;
  /** Credit that can still be used today. */
  credit: number;
  /** When the credit that expires first runs out, or null when there is none. */
  nextExpiry: number | null;
  friends: number;
}

export async function getReferralInfo(uid: string): Promise<ReferralInfo> {
  const code = await ensureReferralCode(uid);
  const now = Date.now();
  const snap = await creditsOf(uid).where("expiresAt", ">", now).orderBy("expiresAt").get();
  const live = snap.docs.filter((d) => Number(d.get("remaining")) > 0);
  const credit = live.reduce((n, d) => n + Number(d.get("remaining")), 0);
  const me = await customers().doc(uid).get();
  return {
    code,
    credit,
    nextExpiry: live.length ? Number(live[0].get("expiresAt")) : null,
    friends: Number(me.get("referralCount")) || 0,
  };
}

/**
 * Checks a friend's code for the signed-in customer. It works for a first booking only, never on your own code,
 * and only once per customer. Returns the referrer and the discount; nothing is changed yet.
 */
export async function checkReferral(codeInput: string, uid: string): Promise<{ code: string; referrerUid: string; off: number }> {
  const code = clean(codeInput);
  const found = await codes().doc(code).get();
  if (!found.exists) throw new ReferralError("That referral code was not found.");
  const referrerUid = String(found.get("uid"));
  if (referrerUid === uid) throw new ReferralError("You can't use your own referral code.");
  const me = await customers().doc(uid).get();
  if (me.get("referredBy")) throw new ReferralError("A referral code has already been used on this account.");
  const bookings = await listCustomerBookings(uid);
  if (bookings.some((b) => !b.cancelled)) throw new ReferralError("Referral codes are for a first booking.");
  return { code, referrerUid, off: REFERRAL_NEW_OFF };
}

/**
 * Takes up to `max` rupees of the customer's usable credit for a booking, using the credit that expires first.
 * Returns what was taken and which entries it came from (so it can be given back).
 */
export async function reserveCredit(uid: string, max: number): Promise<{ total: number; parts: CreditPart[] }> {
  const want = Math.floor(max);
  if (want <= 0) return { total: 0, parts: [] };
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(creditsOf(uid).where("expiresAt", ">", Date.now()).orderBy("expiresAt"));
    const parts: CreditPart[] = [];
    let left = want;
    for (const d of snap.docs) {
      if (left <= 0) break;
      const remaining = Number(d.get("remaining")) || 0;
      const take = Math.min(remaining, left);
      if (take <= 0) continue;
      tx.update(d.ref, { remaining: remaining - take });
      parts.push({ id: d.id, amount: take });
      left -= take;
    }
    return { total: want - left, parts };
  });
}

/** Gives credit back to the entries it was taken from (the booking was cancelled or its payment could not start). */
export async function restoreCredit(uid: string, parts: CreditPart[] | undefined) {
  for (const p of parts ?? []) {
    if (p.amount > 0) await creditsOf(uid).doc(p.id).set({ remaining: FieldValue.increment(p.amount) }, { merge: true });
  }
}

/**
 * Once a referred friend's booking is paid: remember the friend was referred (so the code can't be used again) and
 * credit the person who shared it, valid for a year. Safe to call twice; the reward is given once per friend.
 */
export async function rewardReferrer(friendUid: string, referrerUid: string) {
  const friend = customers().doc(friendUid);
  const referrer = customers().doc(referrerUid);
  await adminDb().runTransaction(async (tx) => {
    const f = await tx.get(friend);
    if (f.get("referredBy")) return;
    const now = Date.now();
    tx.set(friend, { referredBy: referrerUid }, { merge: true });
    tx.set(referrer, { referralCount: FieldValue.increment(1) }, { merge: true });
    tx.set(creditsOf(referrerUid).doc(`from_${friendUid}`), {
      amount: REFERRAL_REWARD,
      remaining: REFERRAL_REWARD,
      createdAt: now,
      expiresAt: now + CREDIT_VALID_MS,
    });
  });
}
