import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';
import { GYM_PROGRESS_COPY, GYM_PROGRESS_TEST_IDS, GYM_ROUTES } from './gym.constants';

/** What one belt system on a member's progress page should show. */
export type MemberProgress = Readonly<{
  systemName: string;
  rankName: string;
  since: string;
  historyLine: string;
  /** The attendances out of the requirement, as the page words it. */
  classesDone: string;
}>;

/** The signed-in member's own rank, history and what is left for the next stripe. */
export class GymProgressPage {
  constructor(private readonly page: Page) {}

  private system(systemName: string): Locator {
    return this.page.getByTestId(GYM_PROGRESS_TEST_IDS.system).filter({ hasText: systemName });
  }

  private listItems(systemName: string, list: string): Locator {
    return this.system(systemName).getByRole('list', { name: list, exact: true }).getByRole('listitem');
  }

  /** Opens the page as the account `session` belongs to. */
  async openAs(session: Readonly<{ accessToken: string; expiresAt: string }>): Promise<void> {
    await seedLocalSession(this.page, LOCAL_ACCOUNT_SESSION_KEY, session);
    await gotoRoute(
      this.page,
      GYM_ROUTES.progress,
      this.page.getByRole('heading', { name: GYM_PROGRESS_COPY.heading, level: 1, exact: true }),
    );
  }

  /** The rank held, the day it dates from, and the promotions behind it. */
  async expectRankAndHistory(progress: MemberProgress): Promise<void> {
    const system = this.system(progress.systemName);
    await expect(system.getByRole('heading', { level: 2 })).toHaveText(progress.rankName);
    await expect(system.getByText(progress.since, { exact: true })).toBeVisible();
    await expect(this.listItems(progress.systemName, GYM_PROGRESS_COPY.history)).toHaveText([progress.historyLine]);
  }

  async expectStillToDo(progress: MemberProgress): Promise<void> {
    await expect(this.listItems(progress.systemName, GYM_PROGRESS_COPY.stillToDo)).toHaveText([progress.classesDone]);
  }
}
