export interface LedgerPoint {
  date: string;
  delta: number;
  reason: string;
}

export interface ForecastPoint {
  date: string;
  qty: number;
}

export interface ForecastResult {
  history: ForecastPoint[];
  projectedDailyUse: number;
  daysOfStockLeft: number | null;
  forecast: ForecastPoint[];
}

// Simple, explainable projection: average daily "dispensed" consumption over
// the observed history, projected forward linearly from current stock.
// Deliberately not a trained ML model -- labeled "Projected usage", not "AI".
export function computeForecast(
  currentQty: number,
  ledger: LedgerPoint[],
): ForecastResult {
  const byDate = new Map<string, number>();
  for (const entry of ledger) {
    if (entry.reason !== "dispensed") continue;
    byDate.set(entry.date, (byDate.get(entry.date) ?? 0) + Math.abs(entry.delta));
  }

  const dates = [...byDate.keys()].sort();
  const history: ForecastPoint[] = dates.map((date) => ({
    date,
    qty: byDate.get(date) ?? 0,
  }));

  const totalDispensed = history.reduce((sum, h) => sum + h.qty, 0);
  const observedDays = Math.max(dates.length, 1);
  const projectedDailyUse =
    totalDispensed > 0
      ? Math.round((totalDispensed / observedDays) * 10) / 10
      : 0;

  const daysOfStockLeft =
    projectedDailyUse > 0
      ? Math.round((currentQty / projectedDailyUse) * 10) / 10
      : null;

  const forecast: ForecastPoint[] = [];
  if (projectedDailyUse > 0) {
    let remaining = currentQty;
    const today = new Date();
    for (let i = 1; i <= 14; i++) {
      remaining = Math.max(0, remaining - projectedDailyUse);
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      forecast.push({
        date: d.toISOString().slice(0, 10),
        qty: Math.round(remaining * 10) / 10,
      });
    }
  }

  return { history, projectedDailyUse, daysOfStockLeft, forecast };
}
