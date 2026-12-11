import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { ACCOUNT_ORDERS_COPY, ACCOUNT_ORDERS_TEST_IDS as IDS, ACCOUNT_ROUTES } from './accounts.constants';

/** What an order's row on the list shows, as the seed and the page's wording give it. */
export type OrderRowExpectation = Readonly<{
  number: string;
  placedOn: string;
  itemsText: string;
  total: string;
  status: string;
}>;

/** The signed-in account's Orders list (`/account/orders`). */
export class AccountOrdersPage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(IDS.root);
  }

  /** The row of one order, found by its number. Other orders of the account may be listed around it. */
  private rowOf(number: string): Locator {
    return this.page
      .getByTestId(IDS.row)
      .filter({ has: this.page.getByRole('link', { name: `View order ${number}`, exact: true }) });
  }

  async goTo(): Promise<void> {
    await gotoRoute(this.page, ACCOUNT_ROUTES.orders, this.root);
  }

  /** Readiness only, asserts nothing: returns once the order's row is on the list, so a scan sees loaded content. */
  async waitUntilListed(number: string): Promise<void> {
    await this.rowOf(number).waitFor();
  }

  /** Readiness only, asserts nothing: returns once the list has loaded, whether it shows orders or the empty notice. */
  async waitUntilLoaded(): Promise<void> {
    await this.page.getByTestId(IDS.row).or(this.page.getByTestId(IDS.empty)).first().waitFor();
  }

  /** Follows the row's "View order <number>" link, the way an account holder reaches one order. */
  async openOrder(number: string): Promise<void> {
    await this.rowOf(number)
      .getByRole('link', { name: `View order ${number}` })
      .click();
  }

  /** Chooses "Return to payment" on the order's row: the page leaves for the order's Stripe payment page. */
  async chooseReturnToPayment(number: string): Promise<void> {
    await this.rowOf(number).getByRole('button', { name: ACCOUNT_ORDERS_COPY.resume }).click();
  }

  /** The order's row shows its number and this status. */
  async expectOrderStatus(number: string, status: string): Promise<void> {
    await expect(this.rowOf(number).getByTestId(IDS.status)).toHaveText(status);
  }

  /** The order's row is not on the list. Call `waitUntilLoaded` first, so the absence is not the loading state. */
  async expectOrderNotListed(number: string): Promise<void> {
    await expect(this.rowOf(number)).toHaveCount(0);
  }

  /** None of the orders has a row. Call `waitUntilListed` on one of the account's own orders first. */
  async expectOrdersNotListed(numbers: readonly string[]): Promise<void> {
    for (const number of numbers) await this.expectOrderNotListed(number);
  }

  async expectOrderListed(number: string): Promise<void> {
    await expect(this.rowOf(number)).toBeVisible();
  }

  /** The row shows the product's name and this status. */
  async expectOrderForProduct(number: string, productName: string, status: string): Promise<void> {
    const row = this.rowOf(number);
    await expect(row).toContainText(productName);
    await expect(row.getByTestId(IDS.status)).toHaveText(status);
  }

  /** The row's date, items, total and status. */
  async expectOrderShows(order: OrderRowExpectation): Promise<void> {
    const row = this.rowOf(order.number);
    await expect(row).toContainText(`Placed ${order.placedOn}`);
    await expect(row).toContainText(order.itemsText);
    await expect(row).toContainText(order.total);
    await expect(row.getByTestId(IDS.status)).toHaveText(order.status);
  }

  /** The row's items, total and status, for an order whose placed date the scenario does not assert. */
  async expectOrderSummary(order: Omit<OrderRowExpectation, 'placedOn'>): Promise<void> {
    const row = this.rowOf(order.number);
    await expect(row).toContainText(order.itemsText);
    await expect(row).toContainText(order.total);
    await expect(row.getByTestId(IDS.status)).toHaveText(order.status);
  }

  /** Absence check scoped to the order's row: the row is there, and holds no way back to payment. */
  async expectNoReturnToPayment(number: string): Promise<void> {
    const row = this.rowOf(number);
    await expect(row).toBeVisible();
    await expect(row.getByTestId(IDS.resume)).toHaveCount(0);
    await expect(row.getByRole('button', { name: ACCOUNT_ORDERS_COPY.resume })).toHaveCount(0);
  }
}
