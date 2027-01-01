import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { SIGN_UP_PAGE_COPY, SIGN_UP_PAGE_TEST_IDS as IDS } from './competitions.constants';

/**
 * The sign-up page for one BJJ Éire competition. Only a `@stripe-paid` spec submits the form, for its own competition
 * through the `signUps` fixture; the `account` fixture aborts any other sign-up.
 */
export class SignUpPage {
  constructor(private readonly page: Page) {}

  private get root(): Locator {
    return this.page.getByTestId(IDS.root);
  }

  async expectForCompetition(name: string): Promise<void> {
    await expect(this.root).toBeVisible();
    await expect(this.page.getByTestId(IDS.heading)).toHaveText(`${SIGN_UP_PAGE_COPY.headingPrefix} ${name}`);
  }

  async expectDivisionsOffered(labels: readonly string[]): Promise<void> {
    await expect(this.page.getByTestId(IDS.divisionOption)).toHaveText([...labels]);
  }

  /** None of these divisions is offered, whatever else is. */
  async expectDivisionsNotOffered(labels: readonly string[]): Promise<void> {
    for (const label of labels) {
      await expect(this.page.getByTestId(IDS.divisionOption).filter({ hasText: label })).toHaveCount(0);
    }
  }

  /** Chooses the division, accepts both consents and continues to payment. */
  async signUpFor(division: string): Promise<void> {
    await this.fillIn(division);
    await this.submit();
  }

  async submit(): Promise<void> {
    await this.page.getByTestId(IDS.submit).click();
  }

  /** The sign-up was refused because every place is taken, and nothing was charged. */
  async expectToldCompetitionIsFull(): Promise<void> {
    await expect(this.page.getByTestId(IDS.formError)).toHaveText(SIGN_UP_PAGE_COPY.full);
  }

  /** Chooses the division and accepts both consents, without continuing. */
  async fillIn(division: string): Promise<void> {
    await this.page.getByTestId(IDS.divisionOption).getByRole('radio', { name: division, exact: true }).check();
    await this.page.getByTestId(IDS.acceptListing).check();
    await this.page.getByTestId(IDS.acceptTerms).check();
  }

  /** Opens the address Stripe sends a competitor to when they leave without paying. */
  async returnUnpaid(address: string): Promise<void> {
    await gotoRoute(this.page, address, this.root);
  }

  async expectToldNothingWasCharged(): Promise<void> {
    await expect(this.page.getByTestId(IDS.abandoned)).toContainText(SIGN_UP_PAGE_COPY.abandoned);
  }

  private get returnToPaymentButton(): Locator {
    return this.page.getByTestId(IDS.abandoned).getByTestId(IDS.resume);
  }

  async expectReturnToPaymentOffered(): Promise<void> {
    await expect(this.returnToPaymentButton).toHaveText(SIGN_UP_PAGE_COPY.resume);
    await expect(this.returnToPaymentButton).toBeEnabled();
  }

  async chooseReturnToPayment(): Promise<void> {
    await this.returnToPaymentButton.click();
  }

  async expectEntryFee(fee: string): Promise<void> {
    await expect(this.page.getByTestId(IDS.fee)).toHaveText(fee);
  }

  async expectToldMustBeEighteen(): Promise<void> {
    await expect(this.page.getByTestId(IDS.under18)).toHaveText(SIGN_UP_PAGE_COPY.underEighteen);
  }

  /** No division to choose and no way to continue to payment. */
  async expectNothingToChooseOrPay(): Promise<void> {
    await expect(this.page.getByTestId(IDS.divisionOption)).toHaveCount(0);
    await expect(this.page.getByTestId(IDS.submit)).toHaveCount(0);
  }

  async expectNotToldMustBeEighteen(): Promise<void> {
    await expect(this.root).toBeVisible();
    await expect(this.page.getByTestId(IDS.under18)).toHaveCount(0);
  }
}
