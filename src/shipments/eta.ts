import { isZone, type ServiceLevel, type Zone } from "../types.js";

/** Non-working days (ISO dates) on which the network does not move parcels. */
export const HOLIDAYS: ReadonlySet<string> = new Set([
  "2026-09-07", // Labor Day
  "2026-11-26", // Thanksgiving
  "2026-12-25", // Christmas Day
  "2027-01-01", // New Year's Day
  "2027-01-18", // Martin Luther King Jr. Day
  "2027-05-31", // Memorial Day
  "2027-07-05", // Independence Day (observed)
  "2027-09-06", // Labor Day
]);

const BASE_TRANSIT_DAYS: Record<ServiceLevel, number> = {
  economy: 5,
  standard: 3,
  express: 1,
};

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/** Formats a date as YYYY-MM-DD in UTC. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Monday to Friday, excluding listed holidays. */
export function isBusinessDay(date: Date): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !HOLIDAYS.has(toIsoDate(date));
}

/** Moves forward by `days` business days; 0 returns the same calendar day. */
export function addBusinessDays(start: Date, days: number): Date {
  const cursor = startOfUtcDay(start);
  let remaining = days;
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isBusinessDay(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

/** Business days in transit: the service base plus one extra day per two zones past zone 1. */
export function transitBusinessDays(serviceLevel: ServiceLevel, zone: Zone): number {
  return BASE_TRANSIT_DAYS[serviceLevel] + Math.floor((zone - 1) / 2);
}

/**
 * Estimates the delivery date. A parcel handed over on a weekend or holiday is
 * collected on the next business day, and transit days count from there.
 */
export function estimateDelivery(shipDate: Date, serviceLevel: ServiceLevel, zone: Zone): Date {
  if (!isZone(zone)) {
    throw new RangeError(`Unknown zone: ${String(zone)}`);
  }
  const day = startOfUtcDay(shipDate);
  const pickup = isBusinessDay(day) ? day : addBusinessDays(day, 1);
  return addBusinessDays(pickup, transitBusinessDays(serviceLevel, zone));
}
