import "server-only";
import { deleteKeys, r2Configured } from "../storage/r2";

type WithFiles = { idProofKey?: unknown; photoKey?: unknown; advanceProofKey?: unknown };

/** The private files (ID proof, photo, advance proof) saved on traveller records. `only` limits which kinds. */
export function travellerFileKeys(docs: WithFiles[], only: (keyof WithFiles)[] = ["idProofKey", "photoKey", "advanceProofKey"]) {
  const keys: string[] = [];
  for (const d of docs) for (const k of only) if (typeof d[k] === "string" && d[k]) keys.push(d[k] as string);
  return keys;
}

/** Deletes files from storage. Never throws: a failed clean-up must not undo the change that caused it. */
export async function deleteTravellerFiles(keys: string[]) {
  if (keys.length === 0 || !r2Configured()) return;
  try {
    await deleteKeys("private", keys);
  } catch (err) {
    console.error("Could not delete traveller files", err);
  }
}
