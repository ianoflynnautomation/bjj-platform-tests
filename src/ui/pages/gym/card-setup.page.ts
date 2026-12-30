import type { Page } from '@playwright/test';
import { checkoutSessionIdOf } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { GYM_CARD_SETUP, GYM_ROUTES } from './gym.constants';

const WAIT_SECONDS = TIMEOUTS.navigation / 1000;

/** The payment provider's hosted page, in test mode, where a new member saves a card. */
export class GymCardSetupPage {
  constructor(private readonly page: Page) {}

  // Playwright's own timeout error lists each address it saw, and a Checkout address must not reach a report. So each
  // wait here answers yes or no, and the error that follows carries neither that error nor an address.
  private hasArrived(at: (url: URL) => boolean, waitUntil: 'domcontentloaded' | 'load'): Promise<boolean> {
    return this.page.waitForURL(at, { timeout: TIMEOUTS.navigation, waitUntil }).then(
      () => true,
      () => false,
    );
  }

  /** When the join is refused the browser stays on the gym's page, and the error says what the form said. */
  private async waitForProviderPage(): Promise<void> {
    if (await this.hasArrived(url => url.origin === GYM_CARD_SETUP.origin, 'domcontentloaded')) return;
    // A closed page has no alert to read, and must not hide the timeout.
    const refusals = await this.page
      .getByRole('alert')
      .allInnerTexts()
      .catch((): string[] => []);
    if (refusals.length > 0) throw new Error(`Joining was refused: ${refusals.join(' ')}`);
    throw new Error(`Stripe's page did not open within ${WAIT_SECONDS} s (${GYM_CARD_SETUP.origin})`);
  }

  /** Saves a test card and waits until the provider sends the member back to the gym. */
  async saveTestCard(nameOnCard: string): Promise<void> {
    await this.waitForProviderPage();
    // Throws, naming only the origin, unless this is a test-mode session: no card is typed into a live one.
    checkoutSessionIdOf(this.page.url());
    const form = this.page.frameLocator(`iframe[title="${GYM_CARD_SETUP.frameTitle}"]`);
    await form
      .getByRole('textbox', { name: GYM_CARD_SETUP.cardNumberLabel })
      .fill(GYM_CARD_SETUP.cardNumber, { timeout: TIMEOUTS.navigation });
    await form.getByRole('textbox', { name: GYM_CARD_SETUP.expiryLabel }).fill(GYM_CARD_SETUP.expiry);
    await form.getByRole('textbox', { name: GYM_CARD_SETUP.securityCodeLabel }).fill(GYM_CARD_SETUP.securityCode);
    await form.getByRole('textbox', { name: GYM_CARD_SETUP.nameLabel }).fill(nameOnCard);
    await form.getByTestId(GYM_CARD_SETUP.submitTestId).click();
    if (!(await this.hasArrived(url => url.pathname === GYM_ROUTES.joinComplete, 'load'))) {
      throw new Error(
        `Stripe's page did not send the visitor back within ${WAIT_SECONDS} s (${GYM_CARD_SETUP.origin})`,
      );
    }
  }
}
