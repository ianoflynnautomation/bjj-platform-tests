import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { FORECAST_COPY, FORECAST_TEST_IDS, INSIGHTS_ROUTES, PERIOD_COPY } from './insights.constants';
import { centsIn, euros } from './money';

type ForecastLocation = Readonly<{ locationId: string; name: string }>;

/** Expected revenue each month to the financial year end. */
export class ForecastPage {
  constructor(private readonly page: Page) {}

  /** The months of a location with no billing before this one. */
  private months(location: ForecastLocation): Locator {
    return this.page
      .getByRole('table', { name: FORECAST_COPY.renewals(location.name), exact: true })
      .getByRole('row')
      .filter({ has: this.page.getByRole('rowheader') });
  }

  async signInAsOwner(): Promise<void> {
    await signInLocalOrganiser(this.page.context().request);
  }

  async open({ locationId }: ForecastLocation): Promise<void> {
    await gotoRoute(
      this.page,
      INSIGHTS_ROUTES.forecast,
      this.page.getByRole('heading', { name: FORECAST_COPY.heading, level: 1, exact: true }),
    );
    await this.page.getByRole('combobox', { name: PERIOD_COPY.location, exact: true }).selectOption(locationId);
  }

  /** The page names the year end, and has these months and no others, in order. */
  async expectMonths(
    location: ForecastLocation,
    { year, months }: Readonly<{ year: number; months: readonly string[] }>,
  ): Promise<void> {
    await expect(this.page.getByText(FORECAST_COPY.yearEnd(`31 December ${year}`))).toBeVisible();
    await expect(this.months(location).getByRole('rowheader')).toContainText([...months]);
    await expect(this.months(location)).toHaveCount(months.length);
  }

  /** Every month reads "{low} to {high}", with its expected figure between the two. */
  async expectRangeAroundEachMonth(location: ForecastLocation): Promise<void> {
    const cells = await this.months(location).getByRole('cell').allInnerTexts();
    expect(cells.length).toBeGreaterThan(0);
    for (let index = 0; index < cells.length; index += 2) {
      const expected = centsIn(cells[index] ?? '');
      const [low = '', high = ''] = (cells[index + 1] ?? '').split(' to ');
      expect(centsIn(low)).toBeLessThanOrEqual(expected);
      expect(centsIn(high)).toBeGreaterThanOrEqual(expected);
    }
  }

  async expectBasedOnRenewals(): Promise<void> {
    await expect(this.page.getByTestId(FORECAST_TEST_IDS.basis)).toContainText(FORECAST_COPY.basis);
  }

  async expectUncertain(): Promise<void> {
    await expect(this.page.getByTestId(FORECAST_TEST_IDS.uncertain)).toContainText(FORECAST_COPY.uncertain);
  }

  async expectShortHistoryReason(): Promise<void> {
    await expect(this.page.getByTestId(FORECAST_TEST_IDS.uncertain)).toContainText(FORECAST_COPY.shortHistory);
  }

  /** The page says so, and every month after this one is exactly the renewals. This month counts only what is to come. */
  async expectRenewalsOnly(location: ForecastLocation, renewals: number): Promise<void> {
    await expect(this.page.getByTestId(FORECAST_TEST_IDS.uncertain)).toContainText(FORECAST_COPY.renewalsOnly);
    const months = this.months(location);
    const count = await months.count();
    for (let index = 1; index < count; index += 1) {
      await expect(months.nth(index).getByRole('cell').first()).toHaveText(euros(renewals));
    }
  }
}
