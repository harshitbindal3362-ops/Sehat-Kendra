export function todayString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoString(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}
