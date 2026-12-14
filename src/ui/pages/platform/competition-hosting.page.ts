import { expect, type Page } from '@playwright/test';
import { gotoRoute } from '@ui/support';

/** The organiser's create form on `/admin/competitions`, as far as `#9113` needs it: the app's copy and test ids. */
export const COMPETITION_CREATE = {
  route: '/admin/competitions',
  savedAddress: /\/admin\/competitions\/([0-9a-f]{24})$/,
} as const;

export const COMPETITION_CREATE_TEST_IDS = {
  form: 'bjjeire-competition-admin-form',
  submit: 'bjjeire-competition-admin-submit',
  hostingLocation: 'competition-hosting-location',
  list: 'bjjeire-competition-admin-list',
  listItem: 'bjjeire-competition-admin-list-item',
  status: 'bjjeire-competition-admin-status',
  generator: 'bjjeire-competition-admin-division-generator',
  generate: 'bjjeire-competition-admin-division-generate',
  divisionRow: 'bjjeire-competition-admin-division-row',
  publish: 'bjjeire-competition-admin-publish',
  cancel: 'bjjeire-competition-admin-cancel',
  cancelConfirm: 'bjjeire-competition-admin-cancel-confirm',
  cancelNotice: 'bjjeire-competition-admin-cancel-notice',
  formNotice: 'bjjeire-competition-admin-form-notice',
} as const;

/** What the edit screen prints for a competition's state and the owner's actions on it. */
export const COMPETITION_LIFECYCLE = {
  draft: 'Draft',
  published: 'Published',
  cancelled: 'Cancelled',
  saved: 'Changes saved.',
  saveChanges: 'Save changes',
  cancelNotice: 'is cancelled',
} as const;

/** One division ticked in the edit screen's generator. */
export type NewDivision = Readonly<{
  discipline: string;
  gender: string;
  ageCategory: string;
  belt: string;
  weightClass: string;
}>;

const LABELS = {
  name: 'Name',
  slug: 'Web address name',
  date: 'Competition day',
  entryFee: /^Entry fee per division/,
  venueName: 'Venue name',
  venueAddress: 'Venue address',
  opensAt: /^Registration opens/,
  closesAt: /^Registration closes/,
} as const;

export type NewHostedCompetition = Readonly<{
  locationName: string;
  name: string;
  slug: string;
  /** `YYYY-MM-DD`. */
  date: string;
  entryFee: string;
  venueName: string;
  venueAddress: string;
  /** `YYYY-MM-DDTHH:mm` on the hosting location's clock. */
  opensAt: string;
  closesAt: string;
}>;

export class CompetitionHostingPage {
  private readonly reached: string[] = [];

  constructor(private readonly page: Page) {}

  private get form() {
    return this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.form);
  }

  /** Opens the organiser's competitions screen and waits for the create form. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, COMPETITION_CREATE.route, this.form);
  }

  /** Fills the create form with `competition`, hosted at the named location, saves it as a draft, and returns its id. */
  async createDraft(competition: NewHostedCompetition): Promise<string> {
    const form = this.form;
    await form
      .getByTestId(COMPETITION_CREATE_TEST_IDS.hostingLocation)
      .selectOption({ label: competition.locationName });
    await form.getByLabel(LABELS.name, { exact: true }).fill(competition.name);
    await form.getByLabel(LABELS.slug, { exact: true }).fill(competition.slug);
    await form.getByLabel(LABELS.date, { exact: true }).fill(competition.date);
    await form.getByLabel(LABELS.entryFee).fill(competition.entryFee);
    await form.getByLabel(LABELS.venueName, { exact: true }).fill(competition.venueName);
    await form.getByLabel(LABELS.venueAddress, { exact: true }).fill(competition.venueAddress);
    await form.getByLabel(LABELS.opensAt).fill(competition.opensAt);
    await form.getByLabel(LABELS.closesAt).fill(competition.closesAt);
    await form.getByTestId(COMPETITION_CREATE_TEST_IDS.submit).click();
    await expect(this.page).toHaveURL(COMPETITION_CREATE.savedAddress);
    const [, id] = COMPETITION_CREATE.savedAddress.exec(new URL(this.page.url()).pathname) ?? [];
    if (!id) throw new Error(`no competition id in ${this.page.url()}`);
    return id;
  }

  /** Opens the organiser's competitions screen and waits for its list. */
  async openList(): Promise<void> {
    await gotoRoute(this.page, COMPETITION_CREATE.route, this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.list));
  }

  /** The list shows the competition once. */
  async expectListed(name: string): Promise<void> {
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.listItem).filter({ hasText: name })).toHaveCount(1);
  }

  /** The list does not show the competition (the list is loaded when `expectListed` has passed for another one). */
  async expectNotListed(name: string): Promise<void> {
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.listItem).filter({ hasText: name })).toHaveCount(0);
  }

  /** Ticks one division in the generator, adds it and saves the draft. */
  async addDivisionAndSave(division: NewDivision): Promise<void> {
    const generator = this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.generator);
    for (const [group, option] of [
      ['Disciplines', division.discipline],
      ['Genders', division.gender],
      ['Age categories', division.ageCategory],
      ['Belts', division.belt],
    ] as const) {
      await generator.getByRole('group', { name: group, exact: true }).getByLabel(option, { exact: true }).check();
    }
    await generator.getByLabel('Weight classes', { exact: true }).fill(division.weightClass);
    await generator.getByTestId(COMPETITION_CREATE_TEST_IDS.generate).click();
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.divisionRow)).toHaveCount(1);
    await this.form.getByRole('button', { name: COMPETITION_LIFECYCLE.saveChanges, exact: true }).click();
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.formNotice)).toHaveText(COMPETITION_LIFECYCLE.saved);
  }

  /** Clicks Publish on the saved draft. */
  async publish(): Promise<void> {
    await this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.publish).click();
  }

  /** Clicks Cancel competition, then confirms the warning. */
  async cancelAndConfirm(): Promise<void> {
    await this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.cancel).click();
    await this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.cancelConfirm).click();
  }

  /** The edit screen's status badge reads `status`. */
  async expectStatus(status: string): Promise<void> {
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.status)).toHaveText(status);
  }

  /**
   * Waits until the edit screen's status badge reads `status`, and records it as reached. A wait, not an assertion:
   * `expectLifecycleReached` is what proves the steps happened.
   */
  async awaitStatus(status: string): Promise<void> {
    await this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.status).filter({ hasText: status }).waitFor();
    this.reached.push(status);
  }

  /** The statuses `awaitStatus` saw, in order, are exactly `statuses`, and the screen still shows the last one. */
  async expectLifecycleReached(statuses: readonly string[]): Promise<void> {
    expect(this.reached).toEqual([...statuses]);
    const last = statuses.at(-1);
    if (last) await this.expectStatus(last);
  }

  /** The cancel action reports the cancellation. */
  async expectCancelNotice(): Promise<void> {
    await expect(this.page.getByTestId(COMPETITION_CREATE_TEST_IDS.cancelNotice)).toContainText(
      COMPETITION_LIFECYCLE.cancelNotice,
    );
  }
}
