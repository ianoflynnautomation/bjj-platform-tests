import { expect, type Locator, type Page } from '@playwright/test';
import { TIMEOUTS } from '@shared/config/timeouts';
import { gotoRoute } from '@ui/support';
import { ERROR, ERROR_TITLE, expectNoError } from '../common/error.page';
import { expectNoDataState } from '../common/empty.page';
import {
  COMPETITION_COPY,
  COMPETITIONS_API_ROUTE,
  FEATURED_COPY,
  FEATURED_TEST_IDS,
  LOAD_ERROR_COPY,
  NO_DATA_COPY,
  TEST_IDS,
} from './competitions.constants';
import type { FeaturedCompetitionExpectation } from './competitions.types';

/** Competitions: the BJJ Éire competitions only. The directory list and its search are retired (app spec 006). */
export class CompetitionsPage {
  constructor(private readonly page: Page) {}

  get header(): Locator {
    return this.page.getByTestId(TEST_IDS.header);
  }

  /** Opens Competitions and waits for its header. */
  async goTo(): Promise<void> {
    await gotoRoute(this.page, '/competitions', this.header);
  }

  /** Opens the card and waits for the competition's own page address, so the next step starts on that page. */
  async openFeaturedCompetition(name: string): Promise<void> {
    await this.featuredCard(name)
      .getByRole('link', { name: `${COMPETITION_COPY.viewLinkPrefix}${name}`, exact: true })
      .click();
    await this.page.waitForURL(/\/competitions\/[^/?]+$/);
  }

  /**
   * Opens Competitions and waits for the BJJ Éire competitions call to answer, so a "nothing is shown" check
   * afterwards runs after the response (mocked or real) has been delivered in full, not only started (`waitForResponse` resolves on headers).
   */
  async goToAwaitingFeatured(): Promise<void> {
    const answered = this.page.waitForResponse(
      response => response.request().method() === 'GET' && COMPETITIONS_API_ROUTE.test(response.url()),
    );
    await this.goTo();
    const response = await answered;
    await response.finished();
  }

  /** The "BJJ Éire competitions" section and its intro line are shown. */
  async expectFeaturedSection(): Promise<void> {
    await expect(this.featuredHeading).toBeVisible();
    await expect(
      this.page.getByTestId(FEATURED_TEST_IDS.section).getByText(FEATURED_COPY.intro, { exact: true }),
    ).toBeVisible();
  }

  /** The page says no BJJ Éire competition is coming up. */
  async expectNoCompetitionsMessage(): Promise<void> {
    await expectNoDataState(this.page, NO_DATA_COPY);
  }

  /** The page says the competitions could not be loaded and offers Retry. */
  async expectLoadError(): Promise<void> {
    await expect(this.page.getByTestId(ERROR.title)).toHaveText(ERROR_TITLE);
    await expect(this.page.getByTestId(ERROR.messageLine1)).toHaveText(LOAD_ERROR_COPY.line1);
    await expect(this.page.getByTestId(ERROR.button)).toHaveText(LOAD_ERROR_COPY.retry);
  }

  /** No section, no heading, no intro line and no empty placeholder in the featured slot. */
  async expectNoFeaturedSection(): Promise<void> {
    const main = this.page.getByRole('main');
    await expect(this.page.getByTestId(FEATURED_TEST_IDS.section)).toHaveCount(0);
    await expect(this.page.getByTestId(FEATURED_TEST_IDS.card)).toHaveCount(0);
    await expect(main.getByText(FEATURED_COPY.heading, { exact: true })).toHaveCount(0);
    await expect(main.getByText(FEATURED_COPY.intro, { exact: true })).toHaveCount(0);
  }

  async expectNoErrorMessage(): Promise<void> {
    await expectNoError(this.page);
  }

  private get featuredHeading(): Locator {
    return this.page
      .getByTestId(FEATURED_TEST_IDS.section)
      .getByRole('heading', { level: 2, name: FEATURED_COPY.heading });
  }

  private get featuredCards(): Locator {
    return this.page.getByTestId(FEATURED_TEST_IDS.card);
  }

  async expectFeaturedOrder(names: readonly string[]): Promise<void> {
    const featuredNames = this.featuredCards.getByRole('heading', { level: 3 });
    await expect(async () => {
      const shown = await featuredNames.allTextContents();
      const positions = names.map(name => shown.indexOf(name));
      expect(positions, `featured names ${JSON.stringify(shown)}`).not.toContain(-1);
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    }).toPass({ timeout: TIMEOUTS.expect });
  }

  async expectFeaturedDetails(expected: FeaturedCompetitionExpectation): Promise<void> {
    const card = this.featuredCard(expected.name);
    await expect(card.getByText(expected.date, { exact: true })).toBeVisible();
    await expect(card.getByText(expected.venue, { exact: true })).toBeVisible();
    await expect(card.getByText(expected.fee, { exact: true })).toBeVisible();
    await expect(card.getByText(expected.divisions, { exact: true })).toBeVisible();
  }

  async expectFeaturedStatus(name: string, status: string): Promise<void> {
    await expect(this.featuredCard(name).getByText(status, { exact: true })).toBeVisible();
  }

  /** The card's logo sits above its name, found by test id because its alt text is empty on purpose. */
  async expectFeaturedLogoAboveName(name: string): Promise<void> {
    const card = this.featuredCard(name);
    const logo = card.getByTestId(FEATURED_TEST_IDS.cardImage);
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', /\/bjjeire-competition\.jpg$/);
    const logoBox = await logo.boundingBox();
    const nameBox = await card.getByRole('heading', { level: 3, name, exact: true }).boundingBox();
    expect(logoBox, `logo box of ${name}`).not.toBeNull();
    expect(nameBox, `name box of ${name}`).not.toBeNull();
    expect(logoBox?.y, `logo of ${name} is above its name`).toBeLessThan(nameBox?.y ?? 0);
  }

  /** The logo has loaded: it is lazy, so it is scrolled into view, then `naturalWidth` is above 0. */
  async expectFeaturedLogoLoaded(name: string): Promise<void> {
    const logo = this.featuredCard(name).getByTestId(FEATURED_TEST_IDS.cardImage);
    await logo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth), {
        message: `logo of ${name} has loaded`,
        timeout: TIMEOUTS.expect,
      })
      .toBeGreaterThan(0);
  }

  /** The card is named by its heading alone: the decorative logo adds nothing to its accessible name. */
  async expectFeaturedCardNamed(name: string): Promise<void> {
    const card = this.page.getByTestId(FEATURED_TEST_IDS.section).getByRole('article', { name, exact: true });
    await expect(card).toBeVisible();
    // The name comes from the heading (`aria-labelledby`), so the logo must add no name of its own.
    await expect(card.getByTestId(FEATURED_TEST_IDS.cardImage)).toHaveAttribute('alt', '');
  }

  private featuredCard(name: string): Locator {
    return this.featuredCards.filter({ has: this.page.getByRole('heading', { level: 3, name, exact: true }) });
  }
}
