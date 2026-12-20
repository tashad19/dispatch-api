import { normalizeTrackingNumber } from "../tracking/trackingNumber.js";
import type { Shipment } from "../shipments/status.js";

/** Read access to shipments; the API never needs more than lookup by tracking number. */
export interface ShipmentStore {
  get(trackingNumber: string): Shipment | undefined;
}

/** Keeps shipments in memory, matching tracking numbers regardless of spacing or case. */
export function createInMemoryStore(shipments: Iterable<Shipment>): ShipmentStore {
  const byNumber = new Map<string, Shipment>();
  for (const shipment of shipments) {
    byNumber.set(normalizeTrackingNumber(shipment.trackingNumber), shipment);
  }
  return {
    get: (trackingNumber) => byNumber.get(normalizeTrackingNumber(trackingNumber)),
  };
}
