export function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}

export function formatDelivery(days: number): string {
  if (days <= 1) return "Tomorrow";
  if (days <= 2) return "In 2 days";
  return `In ${days} days`;
}
