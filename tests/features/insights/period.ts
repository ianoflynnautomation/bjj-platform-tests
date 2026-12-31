import { locationToday } from '@api/features/insights/insights-gym.service';

const DECEMBER = 12;
/** A day that is the same month in every time zone. */
const MID_MONTH = 15;

export type Period = Readonly<{ from: string; to: string }>;

/** The first of this month to today, on the location's calendar. */
export function thisMonth(): Period {
  const to = locationToday();
  return { from: `${to.slice(0, 'YYYY-MM'.length)}-01`, to };
}

export function today(): Period {
  const day = locationToday();
  return { from: day, to: day };
}

/** Today's weekday in full, on the location's calendar. */
export function weekdayToday(): string {
  return new Intl.DateTimeFormat('en-IE', { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${locationToday()}T12:00:00Z`),
  );
}

/**
 * The months the forecast shows for a year that ends on 31 December: this month to December. In December itself it runs
 * to the end of the next year (app spec `insights.md`, `#9310`).
 */
export function monthsToYearEnd(): Readonly<{ year: number; months: readonly string[] }> {
  const [thisYear = 0, month = 0] = locationToday().split('-').map(Number);
  const year = month === DECEMBER ? thisYear + 1 : thisYear;
  const name = new Intl.DateTimeFormat('en-IE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const months: string[] = [];
  for (let at = new Date(Date.UTC(thisYear, month - 1, MID_MONTH)); at.getUTCFullYear() <= year;) {
    months.push(name.format(at));
    at = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, MID_MONTH));
  }
  return { year, months };
}
