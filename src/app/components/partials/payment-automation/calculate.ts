/* Not in a "use client" file: server components need these values, not client references. */
export const DEFAULT_AMOUNT = 830;
export const EXAMPLE = { invoices: 500, amount: DEFAULT_AMOUNT, share: 80 };
export const MAX_INPUT = 1_000_000;

/* A whole number from 1 to the limit, or null when the field cannot be used. */
export function parseInput(raw: string) {
  const value = Number(raw);
  return raw.trim() !== "" && Number.isInteger(value) && value >= 1 && value <= MAX_INPUT ? value : null;
}

/* Invoices are paid in full or not at all, so the money follows the invoice count. */
export function calculate({ invoices, amount, share }: typeof EXAMPLE) {
  const paid = Math.round((invoices * share) / 100);
  const open = invoices - paid;
  return { paid, open, invoiced: invoices * amount, collected: paid * amount, outstanding: open * amount };
}
