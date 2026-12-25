import { z } from "zod";
import { EXPENSE_CATEGORY_IDS } from "./core";
import { DOC_KEY_PATTERN } from "./docs";

const s = z.string().trim();
const ymd = s.regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const amount = z.number().positive("Enter an amount above 0").max(10_000_000, "Amount is too large");

export const captainInputSchema = z.object({
  name: s.min(2, "Enter the captain's name").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  phone: s.max(30).default(""),
});

export const batchInputSchema = z
  .object({
    tripId: s.max(60).default(""),
    tripTitle: s.min(3, "Enter the trip name").max(150),
    location: s.max(150).default(""),
    startDate: ymd,
    endDate: ymd,
    captainUids: z.array(z.string().min(1)).max(6).default([]),
    notes: s.max(1000).default(""),
    /** Seats on this departure; null means no limit. */
    capacity: z.number().int().min(0).max(1000).nullable().default(null),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "The last day can't be before the first day",
    path: ["endDate"],
  });

export const travellerSchema = z.object({
  name: s.min(1, "Name is required").max(120),
  phone: s.max(30).default(""),
  age: z.number().int().min(0).max(120).nullable().default(null),
  gender: s.max(20).default(""),
  pickupPoint: s.max(120).default(""),
  emergencyName: s.max(120).default(""),
  emergencyPhone: s.max(30).default(""),
  medicalNotes: s.max(1000).default(""),
  notes: s.max(1000).default(""),
  // Private documents. Left out (not defaulted) so an edit that doesn't send them never wipes what is saved.
  idProofType: s.max(30).optional(),
  idProofKey: s.regex(DOC_KEY_PATTERN).optional(),
  photoKey: s.regex(DOC_KEY_PATTERN).optional(),
  /** Advance the traveller says they paid (or BTT received) outside the website, in rupees. */
  advanceAmount: z.number().min(0).max(10_000_000).optional(),
  advanceProofKey: s.regex(DOC_KEY_PATTERN).optional(),
});
export type TravellerInput = z.infer<typeof travellerSchema>;

export const advanceSchema = z.object({
  amount,
  date: ymd,
  method: z.enum(["cash", "upi", "bank", "other"]),
  note: s.max(300).default(""),
});

const optionalYmd = z.union([z.literal(""), ymd]).default("");

export const bookingSchema = z.object({
  category: z.enum(["stay", "van", "travel", "food", "permits", "other"]),
  vendor: s.min(1, "Enter who it is booked with").max(120),
  phone: s.max(30).default(""),
  totalCost: z.number().min(0).max(100_000_000).nullable().default(null),
  advancePaid: z.number().min(0, "Enter the advance paid, or 0").max(100_000_000),
  date: optionalYmd,
  note: s.max(500).default(""),
});

export const planNoteSchema = z.object({
  kind: z.enum(["quotation", "enquiry", "other"]),
  title: s.min(1, "Give the note a short title").max(120),
  contactName: s.max(120).default(""),
  phone: s.max(30).default(""),
  amount: z.number().min(0).max(100_000_000).nullable().default(null),
  details: s.max(3000).default(""),
});

export const settlementSchema = z.object({
  direction: z.enum(["captain_to_btt", "btt_to_captain"]),
  amount,
  date: ymd,
  note: s.max(300).default(""),
});

export const expenseInputSchema = z.object({
  category: z.enum(EXPENSE_CATEGORY_IDS),
  description: s.min(2, "Say what the money was spent on").max(300),
  amount,
  date: ymd,
});

export const decisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  approvedAmount: amount.optional(),
  adminNote: s.max(300).default(""),
});

// ---- limits for bill uploads
export const MAX_BILLS_PER_EXPENSE = 4;
export const MAX_BILL_BYTES = 4 * 1024 * 1024;
export const BILL_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

// ---- public registration (booking on the website, or the registration link)

export const MAX_PEOPLE_PER_SUBMISSION = 8;
export const MAX_TRAVELLERS_PER_BATCH = 400;

const phone = s.regex(/^[\d\s+()-]{8,20}$/, "Enter a valid phone number");

export const contactSchema = z.object({
  name: s.min(2, "Enter your name").max(120),
  phone,
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"))]).default(""),
});

/** What people registering themselves must give. BTT-added and imported travellers may leave these out. */
const required = (what: string) => s.min(1, `${what} is required for every traveller`);
export const publicTravellerSchema = travellerSchema.extend({
  phone,
  age: z.number({ error: "Age is required for every traveller" }).int().min(0).max(120),
  gender: required("Gender").max(20),
  pickupPoint: required("Pickup point").max(120),
  emergencyName: required("Emergency contact name").max(120),
  emergencyPhone: phone,
  medicalNotes: required("Medical information (write None if there is none)").max(1000),
  advanceAmount: z.number({ error: "Advance paid is required (enter 0 if unpaid)" }).min(0).max(10_000_000),
  idProofType: z.string({ error: "ID proof type is required" }).trim().min(1, "ID proof type is required").max(30),
  idProofKey: z
    .string({ error: "An ID proof upload is required for every traveller" })
    .regex(DOC_KEY_PATTERN, "An ID proof upload is required for every traveller"),
  photoKey: z
    .string({ error: "A photo upload is required for every traveller" })
    .regex(DOC_KEY_PATTERN, "A photo upload is required for every traveller"),
});

const registrationBase = {
  travellers: z
    .array(publicTravellerSchema)
    .min(1, "Add at least one traveller")
    .max(MAX_PEOPLE_PER_SUBMISSION, `You can register up to ${MAX_PEOPLE_PER_SUBMISSION} people at a time`),
  /** The typed signature of the person agreeing to the consent for everyone in this submission. */
  signature: z.object({
    name: s.min(2, "Type your full name to sign").max(120),
    /** Relationship to a minor, when a parent or guardian is signing. */
    relationship: s.max(60).default(""),
  }),
  consent: z.boolean().refine((v) => v === true, "Please tick the box to agree before sending"),
  /** Honeypot: real people never see this field, so it must stay empty. */
  website: s.max(0).default(""),
};

export const joinSubmitSchema = z.object(registrationBase).refine(
  (d) => phone.safeParse(d.travellers[0].phone).success,
  { message: "Enter a phone number for the first traveller so BTT can reach you", path: ["travellers"] }
);

export const bookSubmitSchema = z.object({
  ...registrationBase,
  tripId: s.min(1).max(60),
  date: ymd,
  contact: contactSchema,
  /** A coupon code from BTT; checked and used up on the server. */
  coupon: s.max(30).optional(),
  /** Ids of the trip's add-ons the customer ticked. Unknown ids are ignored; prices come from the trip. */
  addOns: z.array(s.max(40)).max(10).default([]),
});
