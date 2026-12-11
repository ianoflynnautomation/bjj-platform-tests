import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import {
  ACCOUNT_CHECKOUT_COMPLETE_COPY as COPY,
  ACCOUNT_CHECKOUT_COMPLETE_ROUTE,
  ACCOUNT_CHECKOUT_COMPLETE_TEST_IDS as IDS,
  ACCOUNT_ORDER_DETAILS_PATTERN,
} from './accounts.constants';

/** The page Stripe returns the shopper to, `/shop/checkout/complete?session_id=…`. It creates nothing. */
export class AccountCheckoutCompletePage {
  constructor(private readonly page: Page) {}

  private get notFound(): Locator {
    return this.page.getByTestId(IDS.notFound);
  }

  async goToSession(session: string): Promise<void> {
    await gotoRoute(this.page, ACCOUNT_CHECKOUT_COMPLETE_ROUTE(session), this.page.getByRole('main'));
  }

  /** Opens the address Stripe returns the shopper to once paid and returns the order number the page gives, once it says the payment is confirmed. */
  async returnFromStripe(session: string): Promise<string> {
    await this.goToSession(session);
    await this.waitUntilConfirmed();
    return this.orderNumber();
  }

  /** Readiness only, asserts nothing: returns once the page says the payment is confirmed. */
  async waitUntilConfirmed(): Promise<void> {
    await this.page.getByTestId(IDS.state).filter({ hasText: COPY.confirmed }).waitFor();
  }

  /** The order number the thank-you page shows (`Order BJE-…`), without its label. */
  async orderNumber(): Promise<string> {
    const text = (await this.page.getByTestId(IDS.number).innerText()).trim();
    const number = /^Order\s+(BJE-\S+)$/.exec(text)?.[1];
    if (number === undefined) throw new Error(`The thank-you page does not give an order number: "${text}"`);
    return number;
  }

  async expectCheckoutNotFound(): Promise<void> {
    await expect(this.notFound).toHaveText(new RegExp(COPY.notFound.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }

  /** Nothing on the page reads as an order: no number, amount, address or line item. */
  async expectNoOrderDetails(): Promise<void> {
    await expect(this.page.getByRole('main')).not.toContainText(ACCOUNT_ORDER_DETAILS_PATTERN);
  }
}
