/** Today in Ireland, `YYYY-MM-DD`. */
export const irishToday = (): string => irishDateOf(new Date().toISOString());

/** The Irish date an instant falls on, `YYYY-MM-DD`. */
export function irishDateOf(instant: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(new Date(instant));
}

/** The date `days` before an ISO date. Works on the calendar date alone, so a clock change cannot move it. */
export function daysBefore(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - days);
  return day.toISOString().slice(0, 'YYYY-MM-DD'.length);
}
