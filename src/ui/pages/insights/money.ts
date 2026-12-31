const MINOR_UNITS = 100;

/** Cents as the app writes money: "€1,234.50". */
export function euros(cents: number): string {
  return new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / MINOR_UNITS);
}

/** The cents in an amount the page shows. */
export function centsIn(shown: string): number {
  const cents = Math.round(Number(shown.replace(/[€,]/g, '')) * MINOR_UNITS);
  if (!Number.isSafeInteger(cents)) throw new Error(`"${shown}" is not an amount in euro`);
  return cents;
}
