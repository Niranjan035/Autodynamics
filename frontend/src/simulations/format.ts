const numberFormatter = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

/** Format an engine number without inventing a value when it is null. */
export function num(
  value: number | null | undefined,
  digits = 1,
  fallback = "—",
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return fallback;
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Round a chart value; Recharts renders raw numbers awkwardly at full precision. */
export function chartValue(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

export function count(value: number): string {
  return numberFormatter.format(value);
}

export function percent(value: number | null | undefined, digits = 1): string {
  return value === null || value === undefined || !Number.isFinite(value)
    ? "—"
    : `${num(value, digits)} %`;
}

export function signed(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${num(value, digits)}`;
}
