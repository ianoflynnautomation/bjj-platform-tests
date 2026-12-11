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
} as const;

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
}
