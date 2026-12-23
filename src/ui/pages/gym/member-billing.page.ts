import { expect, type Locator, type Page } from '@playwright/test';
import { signInLocalOrganiser } from '@api/support';
import { gotoRoute } from '@ui/support';
import { stubFeatureFlags } from '@ui/fixtures/feature-flags.fixture';
import { GYM_BILLING_COPY, GYM_BILLING_TEST_IDS, GYM_ROUTES } from './gym.constants';
import { type DeskSale } from './till.page';

/** The owner's view of one member's billing. The desk's till stays open on the other page. */
export class GymMemberBillingPage {
  /** Left open so the till can still show that the receipt was sent. */
  private ownerPage?: Page;

  constructor(private readonly page: Page) {}

  private owner(): Page {
    if (!this.ownerPage) throw new Error('Open the member billing first');
    return this.ownerPage;
  }

  private history(): Locator {
    return this.owner().getByTestId(GYM_BILLING_TEST_IDS.history);
  }

  /**
   * Signs the browser in as the owner and opens this member. A second page, because the desk's
   * page still has to show the receipt confirmation.
   */
  async openAsOwner(sale: DeskSale): Promise<void> {
    await signInLocalOrganiser(this.page.context().request);
    const owner = await this.page.context().newPage();
    this.ownerPage = owner;
    await stubFeatureFlags(owner);
    await gotoRoute(
      owner,
      `${GYM_ROUTES.member}/${encodeURIComponent(sale.memberId)}`,
      owner.getByRole('heading', { name: sale.memberName, level: 1, exact: true }),
    );
    await this.history().waitFor();
  }

  async expectListsInvoiceAndCashPayment(sale: DeskSale): Promise<void> {
    const owner = this.owner();
    const invoice = owner
      .getByTestId(GYM_BILLING_TEST_IDS.invoice)
      .filter({ hasText: sale.memberName })
      .filter({ hasText: GYM_BILLING_COPY.paid });
    const payment = owner
      .getByTestId(GYM_BILLING_TEST_IDS.payment)
      .filter({ hasText: `${sale.paidAmount} by ${GYM_BILLING_COPY.cash}` });
    await expect(this.history().filter({ has: invoice }).filter({ has: payment })).toBeVisible();
  }
}
