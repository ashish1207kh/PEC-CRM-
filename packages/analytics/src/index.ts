export function computeConversionRatePct(converted: number, total: number): number {
  if (!total || total <= 0) return 0;
  return Number(((converted * 100) / total).toFixed(1));
}

export function computeCostPerUnitPaise(totalSpendPaise: number, count: number): number {
  if (!count || count <= 0) return 0;
  return Math.round(totalSpendPaise / count);
}

/**
 * Enforces k=5 privacy suppression on aggregate marketing funnel cells so individuals cannot be inferred.
 */
export function suppressMarketingCell(count: number, kThreshold = 5): string {
  if (count > 0 && count < kThreshold) return `<${kThreshold}`;
  return String(Math.max(0, count));
}
