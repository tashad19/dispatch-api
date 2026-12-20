import type { ServiceLevel, Zone } from "../types.js";

/** Lifecycle states. The happy path runs created -> delivered. */
export type ShipmentStatus =
  | "created"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "exception"
  | "returned";

/** A scan or status update reported for a shipment. `at` is an ISO-8601 timestamp. */
export interface ShipmentEvent {
  status: ShipmentStatus;
  at: string;
  location?: string;
  note?: string;
}

export interface Shipment {
  trackingNumber: string;
  serviceLevel: ServiceLevel;
  zone: Zone;
  origin: string;
  destination: string;
  weightKg: number;
  /** Promised delivery date, YYYY-MM-DD. */
  estimatedDelivery: string;
  status: ShipmentStatus;
  history: ShipmentEvent[];
}

export type NewShipment = Omit<Shipment, "status" | "history">;

const TRANSITIONS: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  created: ["picked_up", "exception"],
  picked_up: ["in_transit", "exception"],
  in_transit: ["out_for_delivery", "exception", "returned"],
  out_for_delivery: ["delivered", "exception"],
  exception: ["in_transit", "returned"],
  delivered: [],
  returned: [],
};

export class InvalidTransitionError extends Error {
  readonly from: ShipmentStatus;
  readonly to: ShipmentStatus;

  constructor(from: ShipmentStatus, to: ShipmentStatus) {
    super(`Invalid shipment transition: ${from} -> ${to}`);
    this.name = "InvalidTransitionError";
    this.from = from;
    this.to = to;
  }
}

/** True when no further events are accepted for a shipment in this status. */
export function isTerminal(status: ShipmentStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

export function canTransition(from: ShipmentStatus, to: ShipmentStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Registers a new shipment with a first `created` history entry. */
export function createShipment(input: NewShipment, createdAt: string): Shipment {
  return {
    ...input,
    status: "created",
    history: [{ status: "created", at: createdAt, location: input.origin }],
  };
}

/**
 * Applies an event and returns a new shipment; the input is never mutated.
 * Throws InvalidTransitionError when the lifecycle does not allow the move.
 */
export function applyEvent(shipment: Shipment, event: ShipmentEvent): Shipment {
  if (!canTransition(shipment.status, event.status)) {
    throw new InvalidTransitionError(shipment.status, event.status);
  }
  return {
    ...shipment,
    status: event.status,
    history: [...shipment.history, { ...event }],
  };
}
