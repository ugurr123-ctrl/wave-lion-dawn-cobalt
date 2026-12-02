import type { CycleRecord } from './types';
/** Insert a real calendar date without moving an existing newer cycle backwards. */
export function addPeriodStart(records: CycleRecord[], currentStart: string, start: string, today: string, cycleLength: number, periodLength: number) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start < '1900-01-01' || start > today) return null;
  const parsed = new Date(`${start}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== start) return null;
  const existing = records.find(record => record.start === start);
  const cycles = existing ? records : [...records, { start, cycleLength, periodLength }].sort((a, b) => a.start.localeCompare(b.start));
  const latest = cycles.reduce((value, record) => record.start > value ? record.start : value, currentStart || start);
  return { cycles, latest, duplicate: Boolean(existing) };
}
