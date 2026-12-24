import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';
import { GYM_MEMBER_APP_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** Longer than a code stays on screen: the app replaces it within 30 seconds. */
const NEXT_CODE_TIMEOUT_MS = 40_000;

/** The home of the member's phone app, where the check-in code is shown. */
export class GymMemberAppPage {
  constructor(private readonly page: Page) {}

  private get checkInCode(): Locator {
    return this.page.getByTestId(GYM_MEMBER_APP_TEST_IDS.checkIn);
  }

  /** Opens the app as the account `session` belongs to, once it shows that member's code. */
  async openAs(session: Readonly<{ accessToken: string; expiresAt: string }>): Promise<void> {
    await seedLocalSession(this.page, LOCAL_ACCOUNT_SESSION_KEY, session);
    await gotoRoute(this.page, GYM_ROUTES.memberHome, this.checkInCode);
  }

  /**
   * The code as the member sees it. The app replaces it as it expires, so read it just before each use.
   */
  async readCheckInCode(): Promise<string> {
    return this.checkInCode.innerText();
  }

  /** Waits, without reopening the app, for it to replace `previous`. Fails if that code stays on screen. */
  async expectCodeReplaced(previous: string): Promise<void> {
    await expect(this.checkInCode).not.toHaveText(previous, { timeout: NEXT_CODE_TIMEOUT_MS });
    await expect(this.checkInCode).toHaveText(/\S/);
  }
}
