import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { GYM_ACCESS_LOG_COPY, GYM_ACCESS_LOG_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** Every attempt to come in, newest first. */
export class GymAccessLogPage {
  constructor(private readonly page: Page) {}

  private entries(memberName: string): Locator {
    return this.page.getByTestId(GYM_ACCESS_LOG_TEST_IDS.row).filter({ hasText: memberName });
  }

  /** The browser must already hold an owner's sign-in. */
  async open(): Promise<void> {
    await gotoRoute(
      this.page,
      GYM_ROUTES.accessLog,
      this.page.getByRole('heading', { name: GYM_ACCESS_LOG_COPY.heading, level: 1, exact: true }),
    );
  }

  /** Exactly one entry for that member, and it let them in. */
  async expectAllowedEntry(memberName: string): Promise<void> {
    await expect(this.entries(memberName)).toHaveText([`${memberName} ${GYM_ACCESS_LOG_COPY.allowed}`]);
  }

  /** Exactly one entry for that member, and it refused them for the plan's hours. */
  async expectRefusedOutsideHours(memberName: string): Promise<void> {
    await expect(this.entries(memberName)).toHaveText([`${memberName} ${GYM_ACCESS_LOG_COPY.refusedOutsideHours}`]);
  }
}
