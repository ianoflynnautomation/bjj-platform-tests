import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { gotoRoute } from '@ui/support';
import { ATTENDANCE_COPY, ATTENDANCE_TEST_IDS, type FillStatus, INSIGHTS_ROUTES } from './insights.constants';
import { choosePeriod, type PeriodAtLocation } from './period-fields';

/** After the class name: Sessions, Check-ins, Average fill. The by-week cell can show the same percentage. */
const AVERAGE_FILL_CELL = 2;

/** Check-ins in one hour of one weekday. `hour` reads "18:00". */
export type HourCount = Readonly<{ weekday: string; hour: string; count: number }>;

/** When members come, and which classes fill. */
export class AttendancePatternsPage {
  constructor(private readonly page: Page) {}

  private classRow(className: string): Locator {
    return this.page.getByTestId(ATTENDANCE_TEST_IDS.classRow).filter({ hasText: className });
  }

  async signInAsOwner(): Promise<void> {
    await signInLocalOrganiser(this.page.context().request);
  }

  async open(period: PeriodAtLocation): Promise<void> {
    await gotoRoute(
      this.page,
      INSIGHTS_ROUTES.attendancePatterns,
      this.page.getByRole('heading', { name: ATTENDANCE_COPY.heading, level: 1, exact: true }),
    );
    await choosePeriod(this.page, period);
  }

  /** The hours are counted just after each check-in is stored, so the page is loaded again until they are all in. */
  async expectBusiest({ weekday, hour, count }: HourCount, period: PeriodAtLocation): Promise<void> {
    const busiest = this.page.getByTestId(ATTENDANCE_TEST_IDS.busiest);
    const text = ATTENDANCE_COPY.busiest(weekday, hour, count);
    let fresh = true;
    await expect(async () => {
      if (!fresh) await this.open(period);
      fresh = false;
      await expect(busiest).toHaveText(text, { timeout: 2_000 });
    }).toPass({ timeout: TIMEOUTS.navigation });
  }

  async expectHours(locationName: string, hours: readonly HourCount[]): Promise<void> {
    const table = this.page.getByRole('table', { name: ATTENDANCE_COPY.hours(locationName), exact: true });
    for (const { weekday, hour, count } of hours) {
      await expect(table.getByTitle(ATTENDANCE_COPY.cell(weekday, hour, count), { exact: true })).toHaveText(
        String(count),
      );
    }
  }

  async expectAverageFill(className: string, percent: number): Promise<void> {
    await expect(this.classRow(className).getByRole('cell').nth(AVERAGE_FILL_CELL)).toHaveText(`${percent}%`);
  }

  async expectFillStatus(className: string, status: FillStatus): Promise<void> {
    await expect(this.classRow(className).getByRole('cell').last()).toHaveText(status);
  }
}
