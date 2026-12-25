import "server-only";
import { z } from "zod";
import { adminDb } from "./firebase/admin";

const s = z.string().trim();

/** A request for a private or customised group trip. */
export const enquirySchema = z.object({
  name: s.min(2, "Enter your name").max(120),
  phone: s.regex(/^[\d\s+()-]{8,20}$/, "Enter a valid phone number"),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"))]).default(""),
  destination: s.min(2, "Tell us where you want to go").max(150),
  groupSize: z.coerce.number().int().min(2, "A private group is 2 or more people").max(500),
  dates: s.max(150).default(""),
  budget: s.max(80).default(""),
  notes: s.max(2000).default(""),
  /** Honeypot: real people never see this field, so it must stay empty. */
  website: s.max(0).default(""),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;
export type EnquiryStatus = "new" | "contacted" | "closed";

export interface EnquiryDoc extends Omit<EnquiryInput, "website"> {
  id: string;
  status: EnquiryStatus;
  createdAt: number;
}

const enquiries = () => adminDb().collection("enquiries");

export async function createEnquiry(input: EnquiryInput): Promise<string> {
  const { website: _website, ...data } = input;
  void _website;
  const ref = await enquiries().add({ ...data, status: "new" as EnquiryStatus, createdAt: Date.now() });
  return ref.id;
}

export async function listEnquiries(): Promise<EnquiryDoc[]> {
  const snap = await enquiries().orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => ({ ...(d.data() as Omit<EnquiryDoc, "id">), id: d.id }));
}

export async function setEnquiryStatus(id: string, status: EnquiryStatus) {
  await enquiries().doc(id).update({ status });
}
