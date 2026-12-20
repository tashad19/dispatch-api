/** Shared vocabulary used across shipments, pricing and the HTTP API. */

export const SERVICE_LEVELS = ["economy", "standard", "express"] as const;
export type ServiceLevel = (typeof SERVICE_LEVELS)[number];

/** Distance bands from the origin hub: 1 is local, 5 is cross-region. */
export const ZONES = [1, 2, 3, 4, 5] as const;
export type Zone = (typeof ZONES)[number];

export function isServiceLevel(value: unknown): value is ServiceLevel {
  return typeof value === "string" && (SERVICE_LEVELS as readonly string[]).includes(value);
}

export function isZone(value: unknown): value is Zone {
  return typeof value === "number" && (ZONES as readonly number[]).includes(value);
}
