import "server-only";
import { randomBytes } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { CONSENT_SECTIONS, CONSENT_VERSION } from "../consent";
import { adminDb } from "../firebase/admin";
import type { BatchDoc, TravellerDoc } from "./core";
import { asBatch, batchRef } from "./store";

const ID = /^[A-Za-z0-9_-]{1,120}$/;
export const newConsentSecret = () => randomBytes(18).toString("base64url");

export class ConsentLinkError extends Error {}

export type ConsentRequest =
  | { state: "ok"; batch: BatchDoc; traveller: TravellerDoc }
  | { state: "signed" | "invalid" };

/** The traveller a consent link was made for, if the link is still good. */
export async function getConsentRequest(batchId: string, travellerId: string, secret: string): Promise<ConsentRequest> {
  if (![batchId, travellerId].every((v) => ID.test(v)) || !/^[A-Za-z0-9_-]{16,64}$/.test(secret)) return { state: "invalid" };
  const [batchSnap, tSnap] = await Promise.all([batchRef(batchId).get(), batchRef(batchId).collection("travellers").doc(travellerId).get()]);
  if (!batchSnap.exists || !tSnap.exists) return { state: "invalid" };
  const t = { id: tSnap.id, ...tSnap.data() } as TravellerDoc & { consentSecret?: string };
  if (t.consentId) return { state: "signed" };
  if (!t.consentSecret || t.consentSecret !== secret) return { state: "invalid" };
  const { consentSecret: _secret, ...traveller } = t;
  void _secret;
  return { state: "ok", batch: asBatch(batchSnap), traveller };
}

/** Saves the signature for one traveller and uses up the link. */
export async function signConsentRequest(
  batchId: string,
  travellerId: string,
  secret: string,
  signature: { name: string; relationship: string },
  ip: string
) {
  if (![batchId, travellerId].every((v) => ID.test(v))) throw new ConsentLinkError("This link is not valid.");
  const tRef = batchRef(batchId).collection("travellers").doc(travellerId);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(tRef);
    const data = snap.data() as (Partial<TravellerDoc> & { consentSecret?: string }) | undefined;
    if (!snap.exists || !data) throw new ConsentLinkError("This link is not valid.");
    if (data.consentId) throw new ConsentLinkError("This consent has already been signed. Thank you!");
    if (!data.consentSecret || data.consentSecret !== secret) throw new ConsentLinkError("This link is not valid or has been replaced.");
    const key = `t_${travellerId}`;
    tx.set(batchRef(batchId).collection("consents").doc(key), {
      version: CONSENT_VERSION,
      text: JSON.stringify(CONSENT_SECTIONS),
      signerName: signature.name,
      relationship: signature.relationship,
      ip,
      signedAt: Date.now(),
      travellers: [{ id: travellerId, name: data.name ?? "" }],
    });
    tx.update(tRef, { consentId: key, consentSecret: FieldValue.delete() });
  });
}
