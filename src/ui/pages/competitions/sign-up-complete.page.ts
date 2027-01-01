import { expect, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { SIGN_UP_COMPLETE, competitionPath } from './competitions.constants';

/** Where Stripe returns a competitor who has paid (`/competitions/{slug}/signup/complete`). */
export class SignUpCompletePage {
  constructor(private readonly page: Page) {}

  /** Opens the address Stripe sends a paid competitor to. */
  async returnPaid(address: string): Promise<void> {
    await gotoRoute(this.page, address, this.page.getByTestId(SIGN_UP_COMPLETE.rootTestId));
  }

  /** The page says the sign-up is confirmed and leads back to that competition. */
  async expectConfirmedFor(slug: string): Promise<void> {
    await expect(
      this.page
        .getByTestId(SIGN_UP_COMPLETE.confirmedTestId)
        .getByRole('heading', { name: SIGN_UP_COMPLETE.confirmedHeading, exact: true }),
    ).toBeVisible();
    await expect(
      this.page
        .getByTestId(SIGN_UP_COMPLETE.rootTestId)
        .getByRole('link', { name: SIGN_UP_COMPLETE.competitionLink, exact: true }),
    ).toHaveAttribute('href', competitionPath(slug));
  }
}
