import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { INSIGHTS_ROUTES, REPORTS_COPY, REPORTS_TEST_IDS, type RevenueSplit } from './insights.constants';
import { euros } from './money';
import { choosePeriod, type PeriodAtLocation } from './period-fields';

const CSV_HEADER = 'metric,dimension,key,label,value,count,base,currency';
const BYTE_ORDER_MARK = '\uFEFF';

type Taken = Readonly<{ total: number; count: number }>;

/** Revenue, retention and attendance reports, and their export. */
export class ReportsPage {
  constructor(private readonly page: Page) {}

  private heading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true });
  }

  /** Figure, Part, Value, Records. */
  private rows(): Locator {
    return this.page.getByTestId(REPORTS_TEST_IDS.row);
  }

  private row(part: string): Locator {
    return this.rows().filter({ has: this.page.getByRole('cell', { name: part, exact: true }) });
  }

  /** Signs this browser in as that staff login, or as the owner, without opening a page. */
  async signIn(email?: string): Promise<void> {
    await signInLocalOrganiser(this.page.context().request, email);
  }

  async openRevenue(period: PeriodAtLocation): Promise<void> {
    await gotoRoute(this.page, INSIGHTS_ROUTES.reports, this.heading(REPORTS_COPY.heading));
    await this.page.getByRole('button', { name: REPORTS_COPY.revenue, exact: true }).click();
    await choosePeriod(this.page, period);
  }

  /** Opens the address as a login that may not use it. */
  async openRefused(): Promise<void> {
    await gotoRoute(this.page, INSIGHTS_ROUTES.reports, this.page.getByTestId(REPORTS_TEST_IDS.tabs));
  }

  async splitBy(split: RevenueSplit): Promise<void> {
    await this.page.getByRole('combobox', { name: REPORTS_COPY.splitBy, exact: true }).selectOption({ label: split });
  }

  async expectTotal(taken: Taken): Promise<void> {
    await this.expectRow(REPORTS_COPY.total, taken);
  }

  /** Under the total there is one part, and it holds all of it. */
  async expectOnlyPart(part: string, taken: Taken): Promise<void> {
    await this.expectRow(part, taken);
    await expect(this.rows()).toHaveCount(2);
  }

  private async expectRow(part: string, { total, count }: Taken): Promise<void> {
    await expect(this.row(part).getByRole('cell')).toHaveText([part, euros(total), String(count)]);
  }

  /** Exports the report on screen and returns the file's text. */
  async exportReport(): Promise<string> {
    const downloading = this.page.waitForEvent('download');
    await this.page.getByRole('button', { name: REPORTS_COPY.export, exact: true }).click();
    return readFile(await (await downloading).path(), 'utf8');
  }

  expectSpreadsheet(csv: string): void {
    expect(csv.replace(BYTE_ORDER_MARK, '').split(/\r?\n/)[0]).toBe(CSV_HEADER);
  }

  /** The file's rows, written as the page writes them, are the rows on screen in the same order. */
  async expectRowsMatch(csv: string): Promise<void> {
    const [, ...lines] = csv.replace(BYTE_ORDER_MARK, '').trim().split(/\r?\n/);
    const rows = this.rows();
    await expect(rows).toHaveCount(lines.length);
    for (const [index, line] of lines.entries()) {
      // No field these reports hold has a comma: the names are the test's own.
      const [metric, , , label, value, count, , currency] = line.split(',');
      expect([metric, currency]).toEqual(['revenue', 'EUR']);
      await expect(rows.nth(index).getByRole('cell')).toHaveText([
        label === '' ? REPORTS_COPY.total : String(label),
        euros(Number(value)),
        String(count),
      ]);
    }
  }

  async expectNotAllowed(): Promise<void> {
    await expect(this.heading(REPORTS_COPY.notAllowed)).toBeVisible();
  }

  async expectNoReportsTab(): Promise<void> {
    await expect(this.page.getByTestId(REPORTS_TEST_IDS.tabs)).toBeVisible();
    await expect(this.page.getByTestId(REPORTS_TEST_IDS.reportsTab)).toHaveCount(0);
  }

  async expectNoRevenue(): Promise<void> {
    await expect(this.page.getByTestId(REPORTS_TEST_IDS.panel)).toHaveCount(0);
    await expect(this.page.getByRole('main')).not.toContainText('€');
  }
}
