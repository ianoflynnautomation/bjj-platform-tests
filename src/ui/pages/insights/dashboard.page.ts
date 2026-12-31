import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { gotoRoute } from '@ui/support';
import {
  DASHBOARD_COPY,
  DASHBOARD_FIGURES,
  DASHBOARD_TEST_IDS,
  type DashboardFigure,
  INSIGHTS_ROUTES,
} from './insights.constants';

const EURO = '€';
const MINOR_UNITS = 100;
/** Time, Class, then Checked in while Attendance is on. */
const CHECKED_IN_CELL = 2;
/** The chart's table is Day, Check-ins. */
const TREND_COUNT_CELL = 1;

/** The three places one check-in is counted. */
export type CheckInCounts = Readonly<{ today: number; inClass: number; inTrend: number }>;

/** Where the gym stands today: figures, the records behind each, today's classes and the seven-day chart. */
export class InsightsDashboardPage {
  constructor(private readonly page: Page) {}

  private card(figure: DashboardFigure): Locator {
    return this.page.getByTestId(DASHBOARD_TEST_IDS.figure).filter({ has: this.cardButton(figure) });
  }

  private cardButton(figure: DashboardFigure): Locator {
    return this.page.getByRole('button', { name: DASHBOARD_COPY.showRecords(figure), exact: true });
  }

  private value(figure: DashboardFigure): Locator {
    return this.card(figure).getByTestId(DASHBOARD_TEST_IDS.figureValue);
  }

  /** Revenue has a card per currency. */
  private euroRevenue(): Locator {
    return this.card(DASHBOARD_FIGURES.revenue).filter({ hasText: EURO });
  }

  private records(figure: DashboardFigure): Locator {
    return this.page
      .getByTestId(DASHBOARD_TEST_IDS.drilldown)
      .filter({ has: this.page.getByRole('heading', { name: figure, level: 2, exact: true }) });
  }

  private recordRows(figure: DashboardFigure): Locator {
    return this.records(figure).getByTestId(DASHBOARD_TEST_IDS.drilldownRow);
  }

  private checkedIn(className: string): Locator {
    return this.page
      .getByTestId(DASHBOARD_TEST_IDS.sessionRow)
      .filter({ hasText: className })
      .getByRole('cell')
      .nth(CHECKED_IN_CELL);
  }

  /** Today is the chart's last day. */
  private trendToday(): Locator {
    return this.page
      .getByTestId(DASHBOARD_TEST_IDS.trend)
      .getByRole('row')
      .last()
      .getByRole('cell')
      .nth(TREND_COUNT_CELL);
  }

  /** Signs this browser in as that staff login, or as the owner, without opening a page. */
  async signIn(email?: string): Promise<void> {
    await signInLocalOrganiser(this.page.context().request, email);
  }

  /** Opens the dashboard, or loads it again, and waits for its figures. */
  async open(): Promise<void> {
    await gotoRoute(
      this.page,
      INSIGHTS_ROUTES.dashboard,
      this.page.getByRole('heading', { name: DASHBOARD_COPY.heading, level: 1, exact: true }),
    );
    await this.value(DASHBOARD_FIGURES.activeMembers).waitFor();
  }

  async openRecords(figure: DashboardFigure): Promise<void> {
    await this.cardButton(figure).click();
    await this.records(figure).getByRole('status').waitFor();
  }

  async readCheckIns(className: string): Promise<CheckInCounts> {
    return {
      today: Number(await this.value(DASHBOARD_FIGURES.checkIns).innerText()),
      inClass: Number(await this.checkedIn(className).innerText()),
      inTrend: Number(await this.trendToday().innerText()),
    };
  }

  /** This month's revenue in euro, in cents. */
  async readEuroRevenue(): Promise<number> {
    const shown = await this.euroRevenue().getByTestId(DASHBOARD_TEST_IDS.figureValue).innerText();
    const cents = Math.round(Number(shown.replace(/[€,]/g, '')) * MINOR_UNITS);
    if (!Number.isSafeInteger(cents)) throw new Error(`"${shown}" is not an amount in euro`);
    return cents;
  }

  async expectFigure(figure: DashboardFigure, count: number): Promise<void> {
    await expect(this.value(figure)).toHaveText(String(count));
  }

  async expectFigureShown(figure: DashboardFigure): Promise<void> {
    await expect(this.value(figure)).toBeVisible();
  }

  async expectNoFigure(figure: DashboardFigure): Promise<void> {
    await expect(this.card(figure)).toHaveCount(0);
  }

  /** This month's euro revenue, with last month's under it. */
  async expectEuroRevenue(cents: number): Promise<void> {
    const amount = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(cents / MINOR_UNITS);
    await expect(this.euroRevenue().getByTestId(DASHBOARD_TEST_IDS.figureValue)).toHaveText(amount);
    await expect(this.euroRevenue()).toContainText(`${DASHBOARD_COPY.lastMonth}${EURO}`);
  }

  async expectClassCheckIns(className: string, count: number): Promise<void> {
    await expect(this.checkedIn(className)).toHaveText(String(count));
  }

  /** The chart is written just after the check-in is stored, so the page is loaded again until it shows. */
  async expectTrendToday(count: number): Promise<void> {
    await expect(async () => {
      await this.open();
      await expect(this.trendToday()).toHaveText(String(count), { timeout: 1_000 });
    }).toPass({ timeout: TIMEOUTS.action });
  }

  /** Opens the figure's records. Each name is listed once; others may be too. */
  async expectRecordsInclude(figure: DashboardFigure, names: readonly string[]): Promise<void> {
    await this.openRecords(figure);
    await this.expectListed(figure, names);
  }

  /** The open list has each name once. */
  async expectListed(figure: DashboardFigure, names: readonly string[]): Promise<void> {
    for (const name of names) await expect(this.recordRows(figure).filter({ hasText: name })).toHaveCount(1);
  }

  /** The figure counts exactly these records, and its list holds these and no others. */
  async expectOnlyRecords(figure: DashboardFigure, names: readonly string[]): Promise<void> {
    await this.expectFigure(figure, names.length);
    await this.expectRecordsInclude(figure, names);
    await expect(this.recordRows(figure)).toHaveCount(names.length);
  }

  /**
   * The open list's count and its rows both equal the figure on the card. Another test may add or erase a member between
   * the two reads, so a mismatch is read again from a fresh page.
   */
  async expectListMatchesFigure(figure: DashboardFigure): Promise<void> {
    let fresh = true;
    await expect(async () => {
      if (!fresh) {
        await this.open();
        await this.openRecords(figure);
      }
      fresh = false;
      const shown = await this.value(figure).innerText();
      await expect(this.records(figure).getByRole('status')).toHaveText(DASHBOARD_COPY.records(shown), {
        timeout: 1_000,
      });
      await expect(this.recordRows(figure)).toHaveCount(Number(shown.replaceAll(',', '')), { timeout: 1_000 });
    }).toPass({ timeout: TIMEOUTS.navigation });
  }
}
