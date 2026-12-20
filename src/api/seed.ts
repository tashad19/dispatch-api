import { estimateDelivery, toIsoDate } from "../shipments/eta.js";
import {
  applyEvent,
  createShipment,
  type Shipment,
  type ShipmentEvent,
} from "../shipments/status.js";
import { generateTrackingNumber } from "../tracking/trackingNumber.js";
import type { ServiceLevel, Zone } from "../types.js";
import { createInMemoryStore, type ShipmentStore } from "./store.js";

interface DemoSpec {
  serial: number;
  serviceLevel: ServiceLevel;
  zone: Zone;
  origin: string;
  destination: string;
  weightKg: number;
  shipDate: string;
  events: ShipmentEvent[];
}

const DEMO_SPECS: readonly DemoSpec[] = [
  {
    serial: 4829175306,
    serviceLevel: "standard",
    zone: 2,
    origin: "Tacoma, WA",
    destination: "Portland, OR",
    weightKg: 2.4,
    shipDate: "2026-12-14",
    events: [
      { status: "picked_up", at: "2026-12-14T15:10:00Z", location: "Tacoma, WA" },
      { status: "in_transit", at: "2026-12-14T22:40:00Z", location: "Tacoma Hub" },
      { status: "out_for_delivery", at: "2026-12-17T07:45:00Z", location: "Portland, OR" },
      { status: "delivered", at: "2026-12-17T13:20:00Z", location: "Portland, OR", note: "Left at front desk" },
    ],
  },
  {
    serial: 1750938264,
    serviceLevel: "express",
    zone: 4,
    origin: "Seattle, WA",
    destination: "Boise, ID",
    weightKg: 0.8,
    shipDate: "2026-12-18",
    events: [
      { status: "picked_up", at: "2026-12-18T14:05:00Z", location: "Seattle, WA" },
      { status: "in_transit", at: "2026-12-18T21:30:00Z", location: "Seattle Hub" },
    ],
  },
  {
    serial: 6032891457,
    serviceLevel: "standard",
    zone: 1,
    origin: "Tacoma, WA",
    destination: "Puyallup, WA",
    weightKg: 12.5,
    shipDate: "2026-12-16",
    events: [
      { status: "picked_up", at: "2026-12-16T16:20:00Z", location: "Tacoma, WA" },
      { status: "in_transit", at: "2026-12-17T05:55:00Z", location: "Tacoma Hub" },
      { status: "out_for_delivery", at: "2026-12-18T08:05:00Z", location: "Puyallup, WA" },
    ],
  },
  {
    serial: 3318420975,
    serviceLevel: "economy",
    zone: 3,
    origin: "Olympia, WA",
    destination: "Yakima, WA",
    weightKg: 7.2,
    shipDate: "2026-12-15",
    events: [
      { status: "picked_up", at: "2026-12-15T16:00:00Z", location: "Olympia, WA" },
      { status: "in_transit", at: "2026-12-16T06:30:00Z", location: "Olympia Hub" },
      {
        status: "exception",
        at: "2026-12-17T11:15:00Z",
        location: "Yakima Hub",
        note: "Address incomplete; recipient contacted",
      },
    ],
  },
  {
    serial: 9205567318,
    serviceLevel: "economy",
    zone: 5,
    origin: "Bellingham, WA",
    destination: "Boise, ID",
    weightKg: 22,
    shipDate: "2026-12-21",
    events: [],
  },
];

function buildShipment(spec: DemoSpec): Shipment {
  const estimated = estimateDelivery(new Date(`${spec.shipDate}T00:00:00Z`), spec.serviceLevel, spec.zone);
  const created = createShipment(
    {
      trackingNumber: generateTrackingNumber(spec.serial),
      serviceLevel: spec.serviceLevel,
      zone: spec.zone,
      origin: spec.origin,
      destination: spec.destination,
      weightKg: spec.weightKg,
      estimatedDelivery: toIsoDate(estimated),
    },
    `${spec.shipDate}T08:00:00Z`,
  );
  return spec.events.reduce(applyEvent, created);
}

/** Five demo shipments covering delivered, in transit, out for delivery, exception and created. */
export function createDemoShipments(): Shipment[] {
  return DEMO_SPECS.map(buildShipment);
}

export function createSeededStore(): ShipmentStore {
  return createInMemoryStore(createDemoShipments());
}
