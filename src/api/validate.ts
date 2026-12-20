import { MAX_DECLARED_VALUE_CENTS, MAX_WEIGHT_KG, type QuoteRequest } from "../pricing/rates.js";
import { SERVICE_LEVELS, isServiceLevel, isZone } from "../types.js";

export type Validation<T> = { ok: true; value: T } | { ok: false; fields: Record<string, string> };

/** Manually validates a POST /quotes body, reporting every invalid field at once. */
export function validateQuoteRequest(body: unknown): Validation<QuoteRequest> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, fields: { body: "must be a JSON object" } };
  }
  const { weightKg, zone, serviceLevel, declaredValue } = body as Record<string, unknown>;

  const weightOk =
    typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0 && weightKg <= MAX_WEIGHT_KG;
  const zoneOk = isZone(zone);
  const serviceOk = isServiceLevel(serviceLevel);
  const valueOk =
    declaredValue === undefined ||
    (typeof declaredValue === "number" &&
      Number.isInteger(declaredValue) &&
      declaredValue >= 0 &&
      declaredValue <= MAX_DECLARED_VALUE_CENTS);

  if (weightOk && zoneOk && serviceOk && valueOk) {
    const value: QuoteRequest = { weightKg, zone, serviceLevel };
    if (declaredValue !== undefined) {
      value.declaredValue = declaredValue;
    }
    return { ok: true, value };
  }

  const fields: Record<string, string> = {};
  if (!weightOk) fields.weightKg = `must be a number greater than 0 and at most ${MAX_WEIGHT_KG}`;
  if (!zoneOk) fields.zone = "must be an integer from 1 to 5";
  if (!serviceOk) fields.serviceLevel = `must be one of: ${SERVICE_LEVELS.join(", ")}`;
  if (!valueOk) {
    fields.declaredValue = `must be an integer number of cents between 0 and ${MAX_DECLARED_VALUE_CENTS}`;
  }
  return { ok: false, fields };
}
