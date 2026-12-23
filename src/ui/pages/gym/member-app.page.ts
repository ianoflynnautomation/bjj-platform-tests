import type { Locator, Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';
import { GYM_MEMBER_APP_TEST_IDS, GYM_ROUTES } from './gym.constants';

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
   * The code as the member sees it. The page fetches it once, as it opens, and the code rotates, so call `openAs`
   * again just before each use.
   */
  async readCheckInCode(): Promise<string> {
    return this.checkInCode.innerText();
  }
}
