import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { GYM_ATTENDANCE_COPY, GYM_ATTENDANCE_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** Who was checked in under each class. */
export class GymAttendancePage {
  constructor(private readonly page: Page) {}

  private classGroup(className: string): Locator {
    return this.page.getByTestId(GYM_ATTENDANCE_TEST_IDS.classGroup).filter({ hasText: className });
  }

  private refusal(memberName: string): Locator {
    return this.page.getByTestId(GYM_ATTENDANCE_TEST_IDS.refusalRow).filter({ hasText: memberName });
  }

  /** The browser must already hold a staff sign-in. */
  async open(): Promise<void> {
    await gotoRoute(
      this.page,
      GYM_ROUTES.attendance,
      this.page.getByRole('heading', { name: GYM_ATTENDANCE_COPY.heading, level: 1, exact: true }),
    );
  }

  /** Lets that member in from the refused check-ins, with the reason staff must give. */
  async letIn(memberName: string, reason: string): Promise<void> {
    const refusal = this.refusal(memberName);
    await refusal.getByTestId(GYM_ATTENDANCE_TEST_IDS.overrideOpen).click();
    await refusal.getByRole('textbox', { name: GYM_ATTENDANCE_COPY.overrideReason, exact: true }).fill(reason);
    await refusal.getByTestId(GYM_ATTENDANCE_TEST_IDS.overrideSubmit).click();
  }

  /** Tries to let that member in with the reason left empty. */
  async attemptLetInWithoutReason(memberName: string): Promise<void> {
    const refusal = this.refusal(memberName);
    await refusal.getByTestId(GYM_ATTENDANCE_TEST_IDS.overrideOpen).click();
    await refusal.getByTestId(GYM_ATTENDANCE_TEST_IDS.overrideSubmit).click();
  }

  async expectReasonRequired(memberName: string): Promise<void> {
    await expect(this.refusal(memberName).getByRole('alert')).toHaveText(GYM_ATTENDANCE_COPY.overrideReasonRequired);
  }

  /** The member is still among the refused check-ins. Letting them in takes them off that list. */
  async expectStillRefused(memberName: string): Promise<void> {
    await expect(this.refusal(memberName)).toBeVisible();
  }

  /** That member's row under that class carries the reason staff gave. */
  async expectListedWithReason(className: string, memberName: string, reason: string): Promise<void> {
    await expect(
      this.classGroup(className).getByTestId(GYM_ATTENDANCE_TEST_IDS.row).filter({ hasText: memberName }),
    ).toContainText(`(${reason})`);
  }

  /** Exactly one row for that member under that class. The rows render with their class, so one means loaded. */
  async expectListedOnce(className: string, memberName: string): Promise<void> {
    await expect(
      this.classGroup(className).getByTestId(GYM_ATTENDANCE_TEST_IDS.row).filter({ hasText: memberName }),
    ).toHaveCount(1);
  }
}
