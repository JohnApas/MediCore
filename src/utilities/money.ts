import Decimal from "decimal.js";

export function formatMoney(value: string | number, currency = "PHP") {
  const amount = new Decimal(value);
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount.toNumber());
}