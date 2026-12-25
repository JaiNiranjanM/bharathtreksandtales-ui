/** Rules for the private documents a traveller uploads (ID proof, passport photo, advance payment proof). Safe for browser and server. */

export const DOC_KINDS = ["id", "photo", "advance"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DOC_MAX_BYTES = 5 * 1024 * 1024;

const IMAGES = ["image/jpeg", "image/png", "image/webp"];
export const DOC_TYPES: Record<DocKind, string[]> = {
  id: [...IMAGES, "application/pdf"],
  photo: IMAGES,
  advance: [...IMAGES, "application/pdf"],
};

export const DOC_LABEL: Record<DocKind, string> = {
  id: "ID proof",
  photo: "Photo",
  advance: "Advance payment proof",
};

export const ID_TYPES = ["Aadhaar", "PAN", "Passport", "Driving licence", "Voter ID", "Other"] as const;

/** Every stored document lives under this folder of the private bucket. */
export const DOC_PREFIX = "traveller-docs/";
export const DOC_KEY_PATTERN = /^traveller-docs\/[A-Za-z0-9_-]{8,40}\/[A-Za-z0-9._-]{1,120}$/;
