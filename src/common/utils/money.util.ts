import Decimal from 'decimal.js';

export const MONEY_SCALE = 6;

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export function toDecimal(value: Decimal.Value): Decimal {
  return new Decimal(value);
}

export function toMoney(value: Decimal.Value): string {
  return toDecimal(value).toDecimalPlaces(MONEY_SCALE).toFixed(MONEY_SCALE);
}
