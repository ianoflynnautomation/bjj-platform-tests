import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { COMPETITOR_PAGES, MY_SIGN_UPS_COPY as COPY, MY_SIGN_UPS_TEST_IDS as IDS } from './competitions.constants';

type SignUpFacts = Readonly<{ competition: string; division: string; fee: string }>;

/** "My sign-ups" (`/account/signups`): the signed-in competitor's sign-ups and what they can do with each. */
export class MySignUpsPage {
  constructor(private readonly page: Page) {}

  async goTo(): Promise<void> {
    const { path, rootTestId } = COMPETITOR_PAGES.mySignUps;
    await gotoRoute(this.page, path, this.page.getByTestId(rootTestId));
  }

  /** The one row for a division. */
  private row(division: string): Locator {
    return this.page.getByTestId(IDS.row).filter({ has: this.page.getByText(division, { exact: true }) });
  }

  private async expectFacts({ competition, division, fee }: SignUpFacts): Promise<void> {
    const row = this.row(division);
    await expect(row).toHaveCount(1);
    await expect(row.getByTestId(IDS.competition).getByRole('link')).toHaveText(competition);
    await expect(row.getByTestId(IDS.division)).toHaveText(division);
    await expect(row.getByTestId(IDS.amount)).toHaveText(fee);
  }

  private status(division: string, status: string): Locator {
    return this.row(division).getByTestId(IDS.status).getByText(status, { exact: true });
  }

  /** Listed as confirmed, with nothing left to pay. */
  async expectConfirmed(signUp: SignUpFacts): Promise<void> {
    await this.expectFacts(signUp);
    await expect(this.status(signUp.division, COPY.confirmed)).toBeVisible();
    await expect(this.row(signUp.division).getByTestId(IDS.resume)).toHaveCount(0);
  }

  /** Listed as awaiting payment, with "Pay now". */
  async expectAwaitingPayment(signUp: SignUpFacts): Promise<void> {
    await this.expectFacts(signUp);
    await expect(this.status(signUp.division, COPY.awaitingPayment)).toBeVisible();
    await expect(this.row(signUp.division).getByTestId(IDS.resume)).toHaveText(COPY.payNow);
  }

  /** Chooses "Cancel sign-up"; nothing is cancelled until `confirmCancel`. */
  async chooseCancel(division: string): Promise<void> {
    await this.row(division).getByTestId(IDS.cancel).click();
  }

  async expectFullRefundPromised(division: string, fee: string): Promise<void> {
    await expect(this.row(division).getByTestId(IDS.cancelWarning)).toHaveText(COPY.refundWarning(fee));
  }

  async confirmCancel(division: string): Promise<void> {
    await this.row(division).getByTestId(IDS.cancelConfirm).click();
  }

  async expectCancelledWithRefund(division: string, fee: string): Promise<void> {
    await expect(this.page.getByTestId(IDS.notice)).toHaveText(COPY.cancelledNotice(fee));
    await expect(this.status(division, COPY.cancelled)).toBeVisible();
  }

  async expectNoRefundWarning(division: string): Promise<void> {
    await expect(this.row(division).getByTestId(IDS.cancelWarning)).toHaveText(COPY.noRefundWarning);
  }

  async expectCancelledWithoutRefund(division: string): Promise<void> {
    await expect(this.page.getByTestId(IDS.notice)).toHaveText(COPY.cancelledNoRefund);
    await expect(this.status(division, COPY.cancelled)).toBeVisible();
  }

  /** Moves the sign-up from one division to another with "Change division". */
  async moveToDivision(from: string, to: string): Promise<void> {
    const row = this.row(from);
    await row.getByTestId(IDS.change).click();
    await row.getByTestId(IDS.changeSelect).selectOption({ label: to });
    await row.getByTestId(IDS.changeSave).click();
  }

  async expectMovedAtNoCharge(): Promise<void> {
    await expect(this.page.getByTestId(IDS.notice)).toHaveText(COPY.moved);
  }

  /** The page has loaded and says there is no sign-up. */
  async expectEmpty(): Promise<void> {
    await expect(this.page.getByTestId(IDS.empty)).toBeVisible();
    await this.expectSignUpTotal(0);
  }

  /** How many sign-ups the page lists. */
  async expectSignUpTotal(total: number): Promise<void> {
    await expect(this.page.getByTestId(IDS.row)).toHaveCount(total);
  }
}
