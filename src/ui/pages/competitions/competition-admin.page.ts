import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';
import { COMPETITION_ADMIN_COPY as COPY, COMPETITION_ADMIN_TEST_IDS as IDS } from './competitions.constants';

/** A competition as the organiser types it into the create form, with the one division to add. */
export type CompetitionDraft = Readonly<{
  locationName: string;
  name: string;
  slug: string;
  /** `YYYY-MM-DD`. */
  date: string;
  entryFee: string;
  /** `YYYY-MM-DDTHH:mm` on the location's clock. */
  opensAt: string;
  closesAt: string;
  division: Readonly<{ discipline: string; gender: string; ageCategory: string; belt: string; weightClass: string }>;
}>;

/** The organiser's BJJ Éire competition management screen (`/admin/competitions`), behind the organiser sign-in gate. */
export class CompetitionAdminPage {
  constructor(private readonly page: Page) {}

  private get signInPrompt(): Locator {
    return this.page.getByTestId(IDS.signIn);
  }

  /** The gate's prompt is the anchor: an anonymous browser holds no organiser account. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, COPY.route, this.signInPrompt);
  }

  private get form(): Locator {
    return this.page.getByTestId(IDS.form);
  }

  /** Opens the screen as a signed-in organiser: the list and the create form. */
  async goToSignedIn(): Promise<void> {
    await gotoRoute(this.page, COPY.route, this.page.getByTestId(IDS.list));
  }

  /** Fills in the create form, saves the draft, adds its division and publishes it. */
  async createAndPublish(draft: CompetitionDraft): Promise<void> {
    const { form } = this;
    await form.getByTestId(IDS.hostingLocation).selectOption({ label: draft.locationName });
    await form.getByLabel('Name', { exact: true }).fill(draft.name);
    await form.getByLabel('Web address name', { exact: true }).fill(draft.slug);
    await form.getByLabel('Competition day', { exact: true }).fill(draft.date);
    await form.getByLabel(/^Entry fee per division/).fill(draft.entryFee);
    await form.getByLabel('Venue name', { exact: true }).fill('PW Hall');
    await form.getByLabel('Venue address', { exact: true }).fill('1 Main Street, Dublin');
    await form.getByLabel(/^Registration opens/).fill(draft.opensAt);
    await form.getByLabel(/^Registration closes/).fill(draft.closesAt);

    const { discipline, gender, ageCategory, belt, weightClass } = draft.division;
    const generator = form.getByTestId(IDS.generator);
    for (const [group, option] of [
      ['Disciplines', discipline],
      ['Genders', gender],
      ['Age categories', ageCategory],
      ['Belts', belt],
    ] as const) {
      await generator.getByRole('group', { name: group, exact: true }).getByLabel(option, { exact: true }).check();
    }
    await generator.getByLabel('Weight classes', { exact: true }).fill(weightClass);
    await generator.getByTestId(IDS.generate).click();
    await form.getByTestId(IDS.divisionRow).waitFor();
    await form.getByTestId(IDS.submit).click();

    await this.page.getByTestId(IDS.status).filter({ hasText: COPY.draft }).waitFor();
    await this.page.getByTestId(IDS.publish).click();
    await this.page.getByTestId(IDS.status).filter({ hasText: COPY.published }).waitFor();
  }

  /** The list has one row for the competition, with this status. */
  async expectListed(name: string, status: string): Promise<void> {
    const row = this.page.getByTestId(IDS.listItem).filter({ has: this.page.getByText(name, { exact: true }) });
    await expect(row).toHaveCount(1);
    await expect(row.getByTestId(IDS.listItemStatus)).toHaveText(status);
  }

  private get signUps(): Locator {
    return this.page.getByTestId(IDS.signUps);
  }

  /** Opens one competition's own screen and waits for its first sign-up. */
  async openSignUps(competitionId: string): Promise<void> {
    await gotoRoute(this.page, `${COPY.route}/${competitionId}`, this.signUps.getByTestId(IDS.signUpRow).first());
  }

  /** Downloads the sign-ups as the screen offers them and returns the file's text. */
  async downloadSignUps(): Promise<string> {
    const downloaded = this.page.waitForEvent('download');
    await this.page.getByTestId(IDS.signUpsExport).click();
    return readFile(await (await downloaded).path(), 'utf8');
  }

  /** One sign-up is listed, with the athlete's name, division and academy. */
  async expectOnlySignUp({ name, division, academy }: Record<'name' | 'division' | 'academy', string>): Promise<void> {
    const row = this.signUps.getByTestId(IDS.signUpRow);
    await expect(row).toHaveCount(1);
    await expect(row.getByText(name, { exact: true })).toBeVisible();
    await expect(row.getByTestId(IDS.signUpDivision)).toHaveText(division);
    await expect(row.getByText(academy, { exact: true })).toBeVisible();
  }

  /** Nothing in the page's main area matches `details`. */
  async expectNowhere(details: RegExp): Promise<void> {
    await expect(this.page.getByRole('main')).not.toContainText(details);
  }

  /** The open competition has no edit form and no button to cancel it, or to move, cancel or refund a sign-up. */
  async expectNoCompetitionControls(): Promise<void> {
    await expect(this.signUps).toBeVisible();
    for (const id of [IDS.form, IDS.cancel, IDS.signUpMove, IDS.signUpCancel]) {
      await expect(this.page.getByTestId(id)).toHaveCount(0);
    }
    await expect(this.page.getByRole('main').getByRole('button', { name: /refund/i })).toHaveCount(0);
  }

  /** The competitions list is shown without the create form. */
  async expectListWithoutCreateForm(): Promise<void> {
    await this.goToSignedIn();
    await expect(this.form).toHaveCount(0);
  }

  async expectSignInPrompt(): Promise<void> {
    await expect(this.signInPrompt.getByRole('heading', { name: COPY.signInHeading })).toBeVisible();
    await expect(this.signInPrompt.getByRole('button', { name: COPY.signInButton })).toBeVisible();
  }

  async expectNoCompetitionListed(): Promise<void> {
    await expect(this.page.getByTestId(IDS.listItem)).toHaveCount(0);
  }
}
