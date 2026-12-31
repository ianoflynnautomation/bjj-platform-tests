import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { CHECKOUT_COMPLETE } from './stores.constants';

/** The page Stripe sends the shopper back to, whether they paid or left. */
export class CheckoutCompletePage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(CHECKOUT_COMPLETE.testId);
  }

  /** Opens the return address Stripe holds for the session. */
  async returnFromStripe(address: string): Promise<void> {
    await gotoRoute(this.page, address, this.root);
  }

  async expectThanksForPaidOrder(number: string): Promise<void> {
    await expect(this.root.getByRole('heading', { name: CHECKOUT_COMPLETE.heading })).toBeVisible();
    await expect(this.root.getByTestId(CHECKOUT_COMPLETE.numberTestId)).toHaveText(`Order ${number}`);
    await expect(this.root.getByTestId(CHECKOUT_COMPLETE.stateTestId)).toHaveText(CHECKOUT_COMPLETE.confirmed);
  }

  async expectNotPaid(): Promise<void> {
    await expect(this.root.getByTestId(CHECKOUT_COMPLETE.stateTestId)).toHaveText(CHECKOUT_COMPLETE.notPaid);
  }

  async expectBackToBasketOffered(): Promise<void> {
    await expect(this.root.getByRole('link', { name: CHECKOUT_COMPLETE.backToBasket })).toBeVisible();
  }
}
