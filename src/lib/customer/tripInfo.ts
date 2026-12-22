import "server-only";
import { findBatchForTripDate, getCaptain } from "../captain/store";
import { getAllPackages } from "../trips";

export interface UpcomingTripInfo {
  captains: { name: string; phone: string }[];
  departure: string;
  returnTime: string;
  pickups: string[];
  carry: string[];
}

/** What a customer needs in the days before a trip: who the captain is, where and when to meet, and what to pack. */
export async function getUpcomingTripInfo(tripId: string, date: string): Promise<UpcomingTripInfo> {
  const [batch, packages] = await Promise.all([findBatchForTripDate(tripId, date).catch(() => null), getAllPackages()]);
  const pkg = packages.find((p) => p.id === tripId);
  const captains = batch
    ? (await Promise.all(batch.captainUids.map((uid) => getCaptain(uid).catch(() => null))))
        .filter((c): c is NonNullable<typeof c> => Boolean(c && c.active))
        .map((c) => ({ name: c.name, phone: c.phone }))
    : [];
  return {
    captains,
    departure: pkg?.departure ?? "",
    returnTime: pkg?.returnTime ?? "",
    pickups: pkg?.pickupLocations ?? [],
    carry: (pkg?.thingsToCarry ?? []).slice(0, 10),
  };
}
