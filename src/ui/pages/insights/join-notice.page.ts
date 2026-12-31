import { expect, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { INSIGHTS_ROUTES, JOIN_NOTICE_TEST_ID } from './insights.constants';

/** The privacy notice an adult reads where they join. Nothing is submitted. */
export class JoinNoticePage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await gotoRoute(this.page, INSIGHTS_ROUTES.join, this.page.getByRole('heading', { name: /^Join /, level: 1 }));
  }

  /** Staff see a label for each adult, and it comes from these three. */
  async expectHealthLabelNotice(): Promise<void> {
    await expect(this.page.getByTestId(JOIN_NOTICE_TEST_ID)).toContainText(
      /Staff at .+ see a label for each adult member, thriving, steady or drifting, .*from attendance, bookings and payments/,
    );
  }
}
