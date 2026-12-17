/**
 * Deterministic canonical serialization for hashing normalized inputs.
 *
 * The engine does not hash by itself (no Web Crypto, no Node crypto). The
 * application layer calls `canonicalStringify` and hashes the returned string.
 * Keys are sorted, array order is preserved, non-finite numbers are rejected,
 * and negative zero is normalized to zero.
 */

export interface CanonicalOptions {
  /** Significant digits used for non-integer numbers. Default 12. */
  readonly precision?: number;
}

function serialize(value: unknown, precision: number, seen: WeakSet<object>): string | undefined {
  if (value === null) return "null";

  switch (typeof value) {
    case "number": {
      if (!Number.isFinite(value)) {
        throw new TypeError("Canonical serialization does not accept non-finite numbers.");
      }
      if (Object.is(value, -0)) return "0";
      if (Number.isInteger(value)) return String(value);
      return String(Number(value.toPrecision(precision)));
    }
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "bigint":
      throw new TypeError("Canonical serialization does not accept bigint values.");
    case "undefined":
    case "function":
    case "symbol":
      return undefined;
    default:
      break;
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) throw new TypeError("Canonical serialization does not accept cycles.");
    seen.add(value);
    const items = value.map((entry) => serialize(entry, precision, seen) ?? "null");
    seen.delete(value);
    return `[${items.join(",")}]`;
  }

  if (value instanceof Date) {
    throw new TypeError("Canonical serialization does not accept Date instances; pass ISO strings.");
  }

  const record = value as Record<string, unknown>;
  if (seen.has(record)) throw new TypeError("Canonical serialization does not accept cycles.");
  seen.add(record);

  const entries: string[] = [];
  for (const key of Object.keys(record).sort()) {
    const serialized = serialize(record[key], precision, seen);
    if (serialized === undefined) continue;
    entries.push(`${JSON.stringify(key)}:${serialized}`);
  }

  seen.delete(record);
  return `{${entries.join(",")}}`;
}

export function canonicalStringify(value: unknown, options: CanonicalOptions = {}): string {
  const precision = options.precision ?? 12;
  if (!Number.isFinite(precision) || precision < 1 || precision > 21) {
    throw new RangeError("canonicalStringify precision must be between 1 and 21.");
  }
  const serialized = serialize(value, precision, new WeakSet());
  if (serialized === undefined) {
    throw new TypeError("canonicalStringify requires a concrete value.");
  }
  return serialized;
}
