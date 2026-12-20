import { randomInt } from "node:crypto";

/** Format: "HL" + 10 serial digits + 1 Luhn check digit, e.g. HL79927398713. */
export const TRACKING_PREFIX = "HL";
const SERIAL_DIGITS = 10;
const TRACKING_PATTERN = /^HL\d{11}$/;

/** Luhn check digit for a string of digits. */
export function checkDigit(payload: string): number {
  let sum = 0;
  // The rightmost payload digit is doubled, then every second digit going left.
  for (let i = payload.length - 1, double = true; i >= 0; i -= 1, double = !double) {
    let digit = Number(payload[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
  }
  return (10 - (sum % 10)) % 10;
}

/** Strips spaces and dashes and upper-cases, so user-typed numbers compare equal. */
export function normalizeTrackingNumber(input: string): string {
  return input.replace(/[\s-]+/g, "").toUpperCase();
}

/** True for a normalized or user-typed tracking number with a correct check digit. */
export function validateTrackingNumber(input: string): boolean {
  const normalized = normalizeTrackingNumber(input);
  if (!TRACKING_PATTERN.test(normalized)) {
    return false;
  }
  const digits = normalized.slice(TRACKING_PREFIX.length);
  return checkDigit(digits.slice(0, SERIAL_DIGITS)) === Number(digits[SERIAL_DIGITS]);
}

/** Builds a tracking number from a serial; a random serial is drawn when omitted. */
export function generateTrackingNumber(serial: number = randomInt(0, 10 ** SERIAL_DIGITS)): string {
  if (!Number.isInteger(serial) || serial < 0 || serial >= 10 ** SERIAL_DIGITS) {
    throw new RangeError(`serial must be an integer between 0 and ${10 ** SERIAL_DIGITS - 1}`);
  }
  const payload = String(serial).padStart(SERIAL_DIGITS, "0");
  return `${TRACKING_PREFIX}${payload}${checkDigit(payload)}`;
}

/** Display form, e.g. "HL 79927 39871 3". Returns the input unchanged when invalid. */
export function formatTrackingNumber(input: string): string {
  if (!validateTrackingNumber(input)) {
    return input;
  }
  const normalized = normalizeTrackingNumber(input);
  const digits = normalized.slice(TRACKING_PREFIX.length);
  return `${TRACKING_PREFIX} ${digits.slice(0, 5)} ${digits.slice(5, 10)} ${digits.slice(10)}`;
}
