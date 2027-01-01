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

  async expectSignInPrompt(): Promise<void> {
    await expect(this.signInPrompt.getByRole('heading', { name: COPY.signInHeading })).toBeVisible();
    await expect(this.signInPrompt.getByRole('button', { name: COPY.signInButton })).toBeVisible();
  }

  async expectNoCompetitionListed(): Promise<void> {
    await expect(this.page.getByTestId(IDS.listItem)).toHaveCount(0);
  }
}
