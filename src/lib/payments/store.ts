import "server-only";
import { deleteTravellerFiles, travellerFileKeys } from "../captain/files";
import { randomBytes } from "crypto";
import { adminDb } from "../firebase/admin";
import type { PriceBreakdown } from "../pricing";
import { batchRef, refreshTravellerCounts } from "../captain/store";
import { restoreCredit, rewardReferrer, type CreditPart } from "../referrals";
import {
  CASHFREE_MODE,
  createCashfreeOrder,
  getCashfreeOrder,
  getCashfreePaymentId,
  terminateCashfreeOrder,
} from "./cashfree";

/** full: the whole booking in one go. advance: the first part. balance: the rest, paid later. */
export type PaymentKind = "full" | "advance" | "balance";

export interface PaymentDoc {
  orderId: string;
  kind: PaymentKind;
  /** The short booking reference the customer sees. */
  ref: string;
  batchId: string;
  /** Ties the payment to the travellers saved in the same submission. */
  submissionId: string;
  tripId: string;
  tripTitle: string;
  date: string;
  seats: number;
  /** Rupees. The price of the whole booking: after offers and add-ons, the coupon, GST, and the grand total. */
  subtotal: number;
  discount: number;
  couponCode: string | null;
  /** The customer whose referral code was used, who earns credit once this booking is paid. */
  referrerUid?: string | null;
  /** Referral credit (rupees) taken off this booking; given back if the booking is cancelled unpaid. */
  creditUsed?: number;
  /** Which credit entries that came from, so it can be returned exactly. */
  creditParts?: CreditPart[];
  gst: number;
  total: number;
  /** What this order charges. For `full` it equals `total`. */
  amount: number;
  /** For an advance: what is still to pay and by when. */
  balance: number;
  balanceDueDate: string | null;
  addOns: string[];
  status: "pending" | "paid" | "cancelled";
  contactName: string;
  contactPhone: string;
  customerUid: string | null;
  cfPaymentId: string | null;
  createdAt: number;
  paidAt: number | null;
}

const payments = () => adminDb().collection("payments");

export interface PaymentSession {
  orderId: string;
  paymentSessionId: string;
  mode: "sandbox" | "production";
  amount: number;
  kind: PaymentKind;
  /** For an advance: the part still to pay after it and its due date. */
  balance: number;
  balanceDueDate: string | null;
}

const phone10 = (p: string) => p.replace(/\D/g, "").slice(-10);

/** Saves what the customer owes for a booking and opens a Cashfree order for what is due now. */
export async function startPayment(input: {
  ref: string;
  batchId: string;
  submissionId: string;
  tripId: string;
  tripTitle: string;
  date: string;
  seats: number;
  price: PriceBreakdown;
  couponCode: string | null;
  referrerUid?: string | null;
  creditUsed?: number;
  creditParts?: CreditPart[];
  addOns: string[];
  contact: { name: string; phone: string; email: string };
  customerUid: string | null;
}): Promise<PaymentSession> {
  const orderId = `btt_${randomBytes(9).toString("hex")}`;
  const { price } = input;
  const kind: PaymentKind = price.isAdvance ? "advance" : "full";

  const { paymentSessionId } = await createCashfreeOrder({
    orderId,
    amount: price.payNow,
    note: `${input.tripTitle} ${input.date} x${input.seats}${price.isAdvance ? " advance" : ""}`,
    customer: {
      id: `c_${phone10(input.contact.phone)}`,
      phone: phone10(input.contact.phone),
      name: input.contact.name,
      email: input.contact.email,
    },
  });

  const doc: PaymentDoc = {
    orderId,
    kind,
    ref: input.ref,
    batchId: input.batchId,
    submissionId: input.submissionId,
    tripId: input.tripId,
    tripTitle: input.tripTitle,
    date: input.date,
    seats: input.seats,
    subtotal: price.subtotal,
    discount: price.coupon,
    couponCode: input.couponCode,
    referrerUid: input.referrerUid ?? null,
    creditUsed: input.creditUsed ?? 0,
    creditParts: input.creditParts ?? [],
    gst: price.gst,
    total: price.total,
    amount: price.payNow,
    balance: price.balance,
    balanceDueDate: price.balanceDueDate,
    addOns: input.addOns,
    status: "pending",
    contactName: input.contact.name,
    contactPhone: input.contact.phone,
    customerUid: input.customerUid,
    cfPaymentId: null,
    createdAt: Date.now(),
    paidAt: null,
  };
  await payments().doc(orderId).set(doc);
  return { orderId, paymentSessionId, mode: CASHFREE_MODE, amount: price.payNow, kind, balance: price.balance, balanceDueDate: price.balanceDueDate };
}

export async function getPayment(orderId: string): Promise<PaymentDoc | null> {
  const snap = await payments().doc(orderId).get();
  return snap.exists ? (snap.data() as PaymentDoc) : null;
}

const sessionOf = (payment: PaymentDoc, paymentSessionId: string): PaymentSession => ({
  orderId: payment.orderId,
  paymentSessionId,
  mode: CASHFREE_MODE,
  amount: payment.amount,
  kind: payment.kind,
  balance: payment.kind === "advance" ? payment.balance : 0,
  balanceDueDate: payment.kind === "advance" ? payment.balanceDueDate : null,
});

/** A fresh checkout session for a payment that is still unpaid (used when the customer closed the window). */
export async function resumePayment(orderId: string): Promise<PaymentSession | null> {
  const payment = await getPayment(orderId);
  if (!payment || payment.status !== "pending") return null;
  const order = await getCashfreeOrder(orderId);
  if (!order || order.status !== "ACTIVE" || !order.paymentSessionId) return null;
  return sessionOf(payment, order.paymentSessionId);
}

export class BalanceError extends Error {}

/**
 * Opens the payment for what is left after an advance. The caller must be the customer who booked (signed in as them,
 * or giving the phone number used on the booking). An unpaid balance order is reused, not duplicated.
 */
export async function startBalancePayment(input: {
  ref: string;
  customerUid: string | null;
  phone?: string;
}): Promise<PaymentSession> {
  const found = await payments().where("ref", "==", input.ref).limit(10).get();
  const docs = found.docs.map((d) => d.data() as PaymentDoc);
  const advance = docs.find((p) => p.kind === "advance" && p.status === "paid");
  const allowed =
    advance &&
    ((input.customerUid && advance.customerUid === input.customerUid) ||
      (input.phone && phone10(input.phone) && phone10(input.phone) === phone10(advance.contactPhone)));
  if (!advance || !allowed) throw new BalanceError("We could not find a booking with a balance to pay.");

  if (docs.some((p) => p.kind === "balance" && p.status === "paid")) {
    throw new BalanceError("The balance for this booking is already paid.");
  }
  if (advance.balance <= 0) throw new BalanceError("There is no balance to pay on this booking.");

  const open = docs.find((p) => p.kind === "balance" && p.status === "pending");
  if (open) {
    const session = await resumePayment(open.orderId);
    if (session) return session;
  }

  const orderId = `btt_${randomBytes(9).toString("hex")}`;
  const { paymentSessionId } = await createCashfreeOrder({
    orderId,
    amount: advance.balance,
    note: `${advance.tripTitle} ${advance.date} balance`,
    customer: {
      id: `c_${phone10(advance.contactPhone)}`,
      phone: phone10(advance.contactPhone),
      name: advance.contactName,
      email: "",
    },
  });
  const doc: PaymentDoc = {
    ...advance,
    orderId,
    kind: "balance",
    amount: advance.balance,
    balance: 0,
    balanceDueDate: null,
    status: "pending",
    cfPaymentId: null,
    createdAt: Date.now(),
    paidAt: null,
  };
  await payments().doc(orderId).set(doc);
  return sessionOf(doc, paymentSessionId);
}

/**
 * Asks Cashfree whether the order is paid and, if so, records it: the payment, each traveller in the booking
 * and the customer's account entry. Safe to call many times (browser check and webhook both do).
 */
export async function settlePayment(orderId: string): Promise<{ found: boolean; paid: boolean }> {
  const payment = await getPayment(orderId);
  if (!payment) return { found: false, paid: false };
  if (payment.status === "paid") return { found: true, paid: true };
  if (payment.status === "cancelled") return { found: true, paid: false };

  const order = await getCashfreeOrder(orderId);
  if (!order || order.status !== "PAID") return { found: true, paid: false };
  // The paid amount must be what we asked for. Anything else is not a payment for this booking.
  if (Math.abs(order.amount - payment.amount) > 0.01) {
    console.error("Payment amount mismatch", orderId, order.amount, payment.amount);
    return { found: true, paid: false };
  }

  const now = Date.now();
  const cfPaymentId = await getCashfreePaymentId(orderId);
  await payments().doc(orderId).update({ status: "paid", paidAt: now, cfPaymentId });

  // A friend's first paid booking earns the person who shared the code their credit.
  if (payment.kind !== "balance" && payment.referrerUid && payment.customerUid) {
    await rewardReferrer(payment.customerUid, payment.referrerUid).catch((err) => console.error("Referral reward failed", err));
  }

  // An advance confirms the seats but leaves a balance; a full or balance payment settles the booking.
  const advanceOnly = payment.kind === "advance" && payment.balance > 0;
  const travellers = await batchRef(payment.batchId)
    .collection("travellers")
    .where("submissionId", "==", payment.submissionId)
    .get();
  const writer = adminDb().batch();
  travellers.docs.forEach((d) =>
    writer.update(
      d.ref,
      advanceOnly
        ? {
            advancePaid: true,
            paidAt: now,
            paymentOrderId: orderId,
            balanceDue: payment.balance,
            balanceDueDate: payment.balanceDueDate,
          }
        : { paid: true, paidAt: now, paymentOrderId: orderId, advancePaid: false, balanceDue: 0 }
    )
  );
  await writer.commit();

  if (payment.customerUid) {
    await adminDb()
      .collection("customers")
      .doc(payment.customerUid)
      .collection("bookings")
      .doc(payment.ref)
      .set(
        advanceOnly
          ? { advancePaid: true, paidAt: now, balance: payment.balance, balanceDueDate: payment.balanceDueDate }
          : { paid: true, advancePaid: false, paidAt: now, balance: 0 },
        { merge: true }
      )
      .catch((err) => console.error("Could not mark customer booking paid", err));
  }
  return { found: true, paid: true };
}

export class CancelError extends Error {}

/**
 * Cancels a booking nobody has paid for and frees its seats. Everyone saved in the same submission goes together
 * (they share one payment). A booking with any money paid cannot be cancelled here; that needs a refund.
 */
export async function cancelUnpaidBooking(batchId: string, travellerId: string): Promise<{ removed: number }> {
  const col = batchRef(batchId).collection("travellers");
  const snap = await col.doc(travellerId).get();
  if (!snap.exists) throw new CancelError("This traveller is already removed.");
  const submissionId = String(snap.get("submissionId") ?? "");

  const group = submissionId ? (await col.where("submissionId", "==", submissionId).get()).docs : [snap];
  const paidAlready = (d: { get(f: string): unknown }) => Boolean(d.get("paid") || d.get("advancePaid"));
  if (group.some(paidAlready)) {
    throw new CancelError("This booking has paid money, so it needs a refund instead. Please handle it with Cashfree.");
  }

  if (submissionId) {
    const open = (await payments().where("submissionId", "==", submissionId).get()).docs
      .map((d) => d.data() as PaymentDoc)
      .filter((p) => p.status === "pending");
    for (const p of open) {
      // They may have paid a moment ago: record that first, and if so refuse.
      if ((await settlePayment(p.orderId)).paid) {
        throw new CancelError("This booking was just paid, so it was not cancelled.");
      }
      if (!(await terminateCashfreeOrder(p.orderId))) {
        // Not closed: re-check, because the only way it stays open is that it was paid meanwhile.
        if ((await settlePayment(p.orderId)).paid) {
          throw new CancelError("This booking was just paid, so it was not cancelled.");
        }
      }
      await payments().doc(p.orderId).update({ status: "cancelled" });
      if (p.creditParts?.length && p.customerUid) await restoreCredit(p.customerUid, p.creditParts).catch(() => {});
    }
    const first = group[0];
    const uid = String(first?.get("customerUid") ?? "");
    const ref = submissionId.slice(0, 6).toUpperCase();
    // Mark the customer's own booking entry, if there is one.
    const owner = (await payments().where("submissionId", "==", submissionId).limit(1).get()).docs[0]?.data() as
      | PaymentDoc
      | undefined;
    const customerUid = owner?.customerUid ?? (uid || null);
    if (customerUid) {
      await adminDb()
        .collection("customers")
        .doc(customerUid)
        .collection("bookings")
        .doc(ref)
        .set({ cancelled: true }, { merge: true })
        .catch((err) => console.error("Could not mark customer booking cancelled", err));
    }
  }

  const files = travellerFileKeys(group.map((d) => d.data() ?? {}));
  const writer = adminDb().batch();
  group.forEach((d) => writer.delete(d.ref));
  await writer.commit();
  await refreshTravellerCounts(batchId);
  // Their ID and photo files are no longer needed. The contact stays in BTT's contact list.
  await deleteTravellerFiles(files);
  return { removed: group.length };
}

export interface BalanceRow {
  ref: string;
  orderId: string;
  tripTitle: string;
  batchId: string;
  date: string;
  seats: number;
  name: string;
  phone: string;
  total: number;
  /** What has been paid so far, and what is left. */
  paid: number;
  remaining: number;
  dueDate: string | null;
  settled: boolean;
  advancePaidAt: number | null;
}

/** Every booking that took an advance: how much is paid, how much is left and when it is due. */
export async function listBalances(): Promise<BalanceRow[]> {
  const advances = (await payments().where("kind", "==", "advance").where("status", "==", "paid").get()).docs.map(
    (d) => d.data() as PaymentDoc
  );
  const balances = (await payments().where("kind", "==", "balance").where("status", "==", "paid").get()).docs.map(
    (d) => d.data() as PaymentDoc
  );
  const settledRefs = new Set(balances.map((b) => `${b.batchId}|${b.ref}`));

  return advances
    .map((a) => {
      const settled = settledRefs.has(`${a.batchId}|${a.ref}`) || a.balance <= 0;
      return {
        ref: a.ref,
        orderId: a.orderId,
        tripTitle: a.tripTitle,
        batchId: a.batchId,
        date: a.date,
        seats: a.seats,
        name: a.contactName,
        phone: a.contactPhone,
        total: a.total,
        paid: settled ? a.total : a.amount,
        remaining: settled ? 0 : a.balance,
        dueDate: a.balanceDueDate,
        settled,
        advancePaidAt: a.paidAt,
      };
    })
    .sort((x, y) => Number(x.settled) - Number(y.settled) || (x.dueDate ?? "").localeCompare(y.dueDate ?? ""));
}
