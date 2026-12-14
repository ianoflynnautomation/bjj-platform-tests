import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';

/** The account holder's own pages (`/account/profile`, `/account/signups`): routes, copy and test ids as the app has them. */
export const ACCOUNT_HOLDER = {
  profileRoute: '/account/profile',
  detailsHeading: 'My details',
  signUpsHeading: 'My sign-ups',
  labels: {
    firstName: 'First name',
    lastName: 'Last name',
    nationality: 'Nationality',
    dateOfBirth: 'Date of birth',
    gender: 'Gender',
    belt: 'Belt',
    academyName: 'Academy name',
    affiliation: 'Affiliation (optional)',
  },
  signedInAs: 'Signed in as',
} as const;

export const ACCOUNT_HOLDER_TEST_IDS = {
  profileRoot: 'competitor-profile-page',
  email: 'competitor-profile-email',
  gold: 'competitor-history-gold',
  silver: 'competitor-history-silver',
  bronze: 'competitor-history-bronze',
  historyRow: 'competitor-history-row',
  signUpsTab: 'account-tab-sign-ups',
  signUpsRoot: 'my-sign-ups-page',
  signUpsRow: 'my-sign-ups-row',
} as const;

const IDS = ACCOUNT_HOLDER_TEST_IDS;
const LABELS = ACCOUNT_HOLDER.labels;

type Medals = Readonly<{ gold: number; silver: number; bronze: number }>;

export class AccountHolderPage {
  private session: Readonly<{ accessToken: string; expiresAt: string }> | undefined;
  private signUpsPage: Page | undefined;

  constructor(private readonly page: Page) {}

  private get profile(): Locator {
    return this.page.getByTestId(IDS.profileRoot);
  }

  private get signUps(): Locator {
    if (!this.signUpsPage) throw new Error('open the sign-ups first');
    return this.signUpsPage.getByTestId(IDS.signUpsRoot);
  }

  private field(label: string): Locator {
    return this.profile.getByLabel(label, { exact: true });
  }

  /** Signs in before the pages load, the way the athlete sign-in leaves the SPA: the session is in `sessionStorage`. */
  async startSignedIn(session: Readonly<{ accessToken: string; expiresAt: string }>): Promise<void> {
    this.session = session;
    await seedLocalSession(this.page, LOCAL_ACCOUNT_SESSION_KEY, session);
  }

  /** Opens Details and waits until the saved details are on screen. */
  async openProfile(): Promise<void> {
    await gotoRoute(this.page, ACCOUNT_HOLDER.profileRoute, this.page.getByRole('main'));
    await this.profile.getByRole('heading', { name: ACCOUNT_HOLDER.detailsHeading }).waitFor();
    await this.profile.getByTestId(IDS.gold).waitFor();
  }

  /** Opens the Sign-ups tab in a second browser tab (the profile stays on screen) and waits for the list. */
  async openSignUps(): Promise<void> {
    if (!this.session) throw new Error('start signed in first');
    const page = await this.page.context().newPage();
    await seedLocalSession(page, LOCAL_ACCOUNT_SESSION_KEY, this.session);
    await gotoRoute(page, ACCOUNT_HOLDER.profileRoute, page.getByRole('main'));
    await page.getByTestId(IDS.signUpsTab).click();
    this.signUpsPage = page;
    await this.signUps.getByTestId(IDS.signUpsRow).first().waitFor();
  }

  async expectSignedInAs(email: string): Promise<void> {
    await expect(this.profile.getByTestId(IDS.email)).toHaveText(`${ACCOUNT_HOLDER.signedInAs} ${email}`);
  }

  async expectName(firstName: string, lastName: string): Promise<void> {
    await expect(this.field(LABELS.firstName)).toHaveValue(firstName);
    await expect(this.field(LABELS.lastName)).toHaveValue(lastName);
  }

  async expectCompetitorDetails(
    shown: Readonly<{
      nationality: string;
      dateOfBirth: string;
      gender: string;
      belt: string;
      academy: string;
      affiliation: string;
    }>,
  ): Promise<void> {
    await expect(this.field(LABELS.nationality).locator('option:checked')).toHaveText(shown.nationality);
    await expect(this.field(LABELS.dateOfBirth)).toHaveValue(shown.dateOfBirth);
    await expect(this.field(LABELS.gender).locator('option:checked')).toHaveText(shown.gender);
    await expect(this.field(LABELS.belt).locator('option:checked')).toHaveText(shown.belt);
    await expect(this.field(LABELS.academyName)).toHaveValue(shown.academy);
    await expect(this.field(LABELS.affiliation)).toHaveValue(shown.affiliation);
  }

  async expectMedals(counts: Medals): Promise<void> {
    await expect(this.profile.getByTestId(IDS.gold)).toHaveText(String(counts.gold));
    await expect(this.profile.getByTestId(IDS.silver)).toHaveText(String(counts.silver));
    await expect(this.profile.getByTestId(IDS.bronze)).toHaveText(String(counts.bronze));
  }

  /** The competitions entered list holds exactly this competition, with these medal counts. */
  async expectOnlyCompetitionEntered(name: string, counts: Medals): Promise<void> {
    const rows = this.profile.getByTestId(IDS.historyRow);
    await expect(rows).toHaveCount(1);
    await expect(rows.first().getByRole('cell')).toHaveText([
      name,
      String(counts.gold),
      String(counts.silver),
      String(counts.bronze),
    ]);
  }

  /** The Sign-ups list holds exactly these divisions, all of this competition, each once. */
  async expectSignUps(competitionName: string, divisions: readonly string[]): Promise<void> {
    const rows = this.signUps.getByTestId(IDS.signUpsRow);
    await expect(rows).toHaveCount(divisions.length);
    for (const division of divisions) {
      const row = rows.filter({ has: this.signUps.page().getByRole('cell', { name: division, exact: true }) });
      await expect(row).toHaveCount(1);
      await expect(row.getByRole('link', { name: competitionName, exact: true })).toBeVisible();
    }
  }
}
