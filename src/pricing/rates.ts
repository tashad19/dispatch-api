import type { ServiceLevel, Zone } from "../types.js";

export const MAX_WEIGHT_KG = 150;
/** Largest declared value we insure: $10,000. */
export const MAX_DECLARED_VALUE_CENTS = 1_000_000;

const INSURANCE_RATE_BP = 100; // 1% of declared value
const INSURANCE_MINIMUM_CENTS = process.env.INSURANCE_MINIMUM_CENTS ?? 150;
const FUEL_SURCHARGE_BP = 850; // 8.5% of shipping
const BASIS_POINTS = 10_000;

/** Base price by weight tier; heavier parcels add a per-kg charge past the last tier. */
const WEIGHT_TIERS: readonly { upToKg: number; cents: number }[] = [
  { upToKg: 1, cents: 650 },
  { upToKg: 5, cents: 950 },
  { upToKg: 20, cents: 1600 },
  { upToKg: 50, cents: 2800 },
];
const OVERWEIGHT_CENTS_PER_KG = 60;

const ZONE_MULTIPLIER_BP: Record<Zone, number> = {
  1: 10_000,
  2: 11_500,
  3: 13_500,
  4: 16_000,
  5: 19_000,
};

const SERVICE_MULTIPLIER_BP: Record<ServiceLevel, number> = {
  economy: 8_500,
  standard: 10_000,
  express: 17_500,
};

export interface QuoteRequest {
  weightKg: number;
  zone: Zone;
  serviceLevel: ServiceLevel;
  /** Declared value in integer cents; omit or pass 0 for no insurance. */
  declaredValue?: number;
}

export interface Quote {
  currency: "USD";
  serviceLevel: ServiceLevel;
  zone: Zone;
  weightKg: number;
  baseCents: number;
  shippingCents: number;
  fuelSurchargeCents: number;
  insuranceCents: number;
  totalCents: number;
}

/** Integer division rounding half up, so money never passes through floating point. */
function roundedDiv(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export function baseRateCents(weightKg: number): number {
  const tier = WEIGHT_TIERS.find((candidate) => weightKg <= candidate.upToKg);
  if (tier) {
    return tier.cents;
  }
  const last = WEIGHT_TIERS[WEIGHT_TIERS.length - 1];
  const overweightKg = Math.ceil(weightKg - last.upToKg);
  return last.cents + overweightKg * OVERWEIGHT_CENTS_PER_KG;
}

export function insuranceCents(declaredValue: number): number {
  if (declaredValue === 0) {
    return 0;
  }
  return Math.max(INSURANCE_MINIMUM_CENTS, roundedDiv(declaredValue * INSURANCE_RATE_BP, BASIS_POINTS));
}

/** Prices a parcel. Throws RangeError for weights or values outside the supported range. */
export function quoteRate(request: QuoteRequest): Quote {
  const { weightKg, zone, serviceLevel, declaredValue = 0 } = request;
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > MAX_WEIGHT_KG) {
    throw new RangeError(`weightKg must be greater than 0 and at most ${MAX_WEIGHT_KG}`);
  }
  if (!Number.isInteger(declaredValue) || declaredValue < 0 || declaredValue > MAX_DECLARED_VALUE_CENTS) {
    throw new RangeError(`declaredValue must be an integer between 0 and ${MAX_DECLARED_VALUE_CENTS} cents`);
  }

  const baseCents = baseRateCents(weightKg);
  const shippingCents = roundedDiv(
    baseCents * ZONE_MULTIPLIER_BP[zone] * SERVICE_MULTIPLIER_BP[serviceLevel],
    BASIS_POINTS * BASIS_POINTS,
  );
  const fuelSurchargeCents = roundedDiv(shippingCents * FUEL_SURCHARGE_BP, BASIS_POINTS);
  const insurance = insuranceCents(declaredValue);

  return {
    currency: "USD",
    serviceLevel,
    zone,
    weightKg,
    baseCents,
    shippingCents,
    fuelSurchargeCents,
    insuranceCents: insurance,
    totalCents: shippingCents + fuelSurchargeCents + insurance,
  };
}
