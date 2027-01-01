import { expect, type Locator, type Page } from '@playwright/test';
import {
  ACCOUNT_ENTRY_PATTERN,
  ADMIN_NAV_LINK,
  BASKET_PATH,
  HEADER_BUTTON_NAMES,
  HEADER_TEST_IDS,
  RETIRED_NAME_ENTRY_PATTERN,
  SUPPORT_CONTROL_PATTERN,
  THEME_STORAGE_KEY,
  THEME_SWITCH_LABELS,
  Theme,
} from './header.constants';

export class HeaderSection {
  constructor(private readonly page: Page) {}

  /** The page links in the desktop navigation; there is always at least one while a feature is on. */
  private get pageLinks(): Locator {
    return this.page.getByTestId(HEADER_TEST_IDS.desktopLinks).getByRole('link');
  }

  private get navigation(): Locator {
    return this.page.getByTestId(HEADER_TEST_IDS.navigation);
  }

  async openPage(name: string): Promise<void> {
    await this.navigation.getByRole('link', { name, exact: true }).click();
  }

  /** Opens the account from the header's account entry (shown while BJJ Éire competitions or merch is on). */
  async openAccount(): Promise<void> {
    await this.page.getByTestId(HEADER_TEST_IDS.accountLink).click();
  }

  /** Exactly one link or button in the navigation is named like an account control, and it is the account entry. */
  async expectOneAccountEntry(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.navigation.getByRole('link', { name: ACCOUNT_ENTRY_PATTERN })).toHaveCount(1);
    await expect(this.navigation.getByRole('button', { name: ACCOUNT_ENTRY_PATTERN })).toHaveCount(0);
    await expect(this.page.getByTestId(HEADER_TEST_IDS.accountLink)).toHaveCount(1);
  }

  /** The desktop navigation offers a link named `name` that goes to `path`. */
  async expectPageLink(name: string, path: string): Promise<void> {
    await expect(this.navigation.getByRole('link', { name, exact: true })).toHaveAttribute('href', path);
  }

  async expectNoPageLink(name: string): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.navigation.getByRole('link', { name, exact: true })).toHaveCount(0);
  }

  /**
   * Whether the shown navigation offers the Admin link, read once for a later assertion. Asserts nothing: it waits
   * for the first page link, so an absent Admin link means the header has rendered without it, not that it has not
   * rendered yet.
   */
  async hasAdminLink(): Promise<boolean> {
    await this.pageLinks.first().waitFor();
    return (await this.navigation.getByRole('link', { name: ADMIN_NAV_LINK.name, exact: true }).count()) > 0;
  }

  /** The navigation shows no Admin link. Waits for a page link first, so a header that has not rendered cannot pass. */
  async expectNoAdminLink(): Promise<void> {
    await expect(this.pageLinks.first()).toBeVisible();
    await expect(this.navigation.getByRole('link', { name: ADMIN_NAV_LINK.name, exact: true })).toHaveCount(0);
  }

  /** No navigation entry leads to an address starting with `prefix`. Waits for a page link first, so an empty header cannot pass. */
  async expectNoEntryUnder(prefix: string): Promise<void> {
    await expect(this.pageLinks.first()).toBeVisible();
    await expect(this.navigation.locator(`a[href^="${prefix}"]`)).toHaveCount(0);
  }

  /** The navigation shows the Admin link, leading to `/admin`. */
  async expectAdminLink(): Promise<void> {
    await this.expectPageLink(ADMIN_NAV_LINK.name, ADMIN_NAV_LINK.path);
  }

  async expectVisible(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.page.getByTestId(HEADER_TEST_IDS.logoLink)).toBeVisible();
  }

  /** The desktop page links are exactly `names`, in order. The logo and icon links sit outside this list. */
  async expectPageLinks(names: readonly string[]): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.page.getByTestId(HEADER_TEST_IDS.desktopLinks).getByRole('link')).toHaveText([...names]);
  }

  /** No link or button carries the retired name of BJJ Éire competitions. */
  async expectNoRetiredNameEntry(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.navigation.getByRole('link', { name: RETIRED_NAME_ENTRY_PATTERN })).toHaveCount(0);
    await expect(this.navigation.getByRole('button', { name: RETIRED_NAME_ENTRY_PATTERN })).toHaveCount(0);
  }

  /** Closed world: the only buttons are the known ones, and no link is named like an account control. */
  async expectNoAccountEntry(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(this.navigation.getByRole('link', { name: ACCOUNT_ENTRY_PATTERN })).toHaveCount(0);
    await expect(this.navigation.getByRole('button')).toHaveCount(1);
    await expect(this.navigation.getByRole('button', { name: HEADER_BUTTON_NAMES.themeToggle })).toHaveCount(1);
  }

  /** Whether the logo ends before the leftmost header control (link or button, not the open menu's) begins, right now. */
  private async logoIsClearOfControls(): Promise<boolean> {
    const logo = this.page.getByTestId(HEADER_TEST_IDS.logoLink);
    const logoBox = await logo.boundingBox();
    const controls = this.navigation.getByRole('link').or(this.navigation.getByRole('button'));
    const controlLefts = await controls.evaluateAll(
      (elements, [logoTestId, panelTestId]) =>
        elements.flatMap(element => {
          const { x, width } = element.getBoundingClientRect();
          const inPanel = element.closest(`[data-testid="${panelTestId}"]`) !== null;
          return width > 0 && !inPanel && element.getAttribute('data-testid') !== logoTestId ? [x] : [];
        }),
      [HEADER_TEST_IDS.logoLink, HEADER_TEST_IDS.mobilePanel],
    );
    return logoBox !== null && controlLefts.length > 0 && controlLefts.every(x => logoBox.x + logoBox.width <= x);
  }

  /** Polls until the logo is clear of the controls, so a header still laying out is not read too early. */
  async expectLogoClearOfControls(): Promise<void> {
    await expect.poll(() => this.logoIsClearOfControls()).toBe(true);
  }

  /** The basket link is on screen in the header bar while the menu is closed. */
  async expectBasketInBar(): Promise<void> {
    await expect(this.page.getByTestId(HEADER_TEST_IDS.mobileToggle)).toBeVisible();
    await expect(this.page.getByTestId(HEADER_TEST_IDS.mobilePanel)).toBeHidden();
    const basket = this.navigation.getByTestId(HEADER_TEST_IDS.basketLink);
    await expect(basket).toBeVisible();
    await expect(basket).toBeInViewport({ ratio: 1 });
    await expect(basket).toHaveAttribute('href', BASKET_PATH);
  }

  /** No button or link in the navigation is the retired Support button. */
  async expectNoSupportControl(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(
      this.navigation
        .getByRole('button', { name: SUPPORT_CONTROL_PATTERN })
        .or(this.navigation.getByRole('link', { name: SUPPORT_CONTROL_PATTERN })),
    ).toHaveCount(0);
  }

  /** Opens the menu the navigation collapses into below desktop width. */
  async openMobileMenu(): Promise<void> {
    await this.page.getByTestId(HEADER_TEST_IDS.mobileToggle).click();
    await this.page.getByTestId(HEADER_TEST_IDS.mobilePanel).waitFor();
  }

  /** The open menu shows a link named `name` that goes to `path`. */
  async expectMenuLink(name: string, path: string): Promise<void> {
    const link = this.page.getByTestId(HEADER_TEST_IDS.mobilePanel).getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', path);
  }

  /** The React-rendered theme control of a page showing `shown`: it offers the other theme. */
  private themeControlShowing(shown: Theme): Locator {
    const offered = shown === Theme.Light ? Theme.Dark : Theme.Light;
    return this.navigation.getByRole('button', { name: THEME_SWITCH_LABELS[offered], exact: true });
  }

  /**
   * Clicks the theme toggle (it only offers the other theme), then waits for the control to offer the theme after
   * `to`, so the switch has taken effect before the next read.
   */
  async switchTheme(to: Theme): Promise<void> {
    await this.navigation.getByRole('button', { name: THEME_SWITCH_LABELS[to], exact: true }).click();
    await this.themeControlShowing(to).waitFor();
  }

  /**
   * Saves `value` as the visitor's theme before the page's own scripts run. It is written once per tab (a
   * `sessionStorage` marker), so a reload keeps whatever the app saved since instead of seeding it again.
   */
  async saveThemeBeforeVisit(value: string): Promise<void> {
    await this.page.addInitScript(
      ([key, saved]) => {
        const marker = `${key}:seeded`;
        if (sessionStorage.getItem(marker) === null) {
          sessionStorage.setItem(marker, 'true');
          localStorage.setItem(key, saved);
        }
      },
      [THEME_STORAGE_KEY, value] as const,
    );
  }

  /**
   * Dark carries the `dark` class and light does not. Neither carries the retired `competition` class. The page
   * shell's inline script sets the `dark` class before React mounts, so the class alone could be that script's
   * and not the app's theme. The assertion therefore waits for the React-rendered control that offers the other
   * theme first.
   */
  async expectTheme(theme: Theme): Promise<void> {
    await expect(this.themeControlShowing(theme)).toBeVisible();
    const root = this.page.locator('html');
    if (theme === Theme.Light) {
      await expect(root).not.toHaveClass(/\bdark\b/);
    } else {
      await expect(root).toHaveClass(/\bdark\b/);
    }
    await expect(root).not.toHaveClass(/\bcompetition\b/);
  }

  /**
   * The theme the app has chosen, read once for a later assertion. Asserts nothing. It is taken from the
   * React-rendered theme control (its label comes from the app's theme state), not from the `html` class: the page
   * shell's inline script sets that class before React mounts, and on the first render React's own effect may not
   * have run yet, so the class alone could be the script's guess rather than the app's choice.
   */
  async readTheme(): Promise<Theme> {
    const dark = this.themeControlShowing(Theme.Dark);
    await dark.or(this.themeControlShowing(Theme.Light)).waitFor();
    return (await dark.count()) > 0 ? Theme.Dark : Theme.Light;
  }

  /**
   * The theme the page shows (its `html` class) and the name of the theme control, read once for a later
   * assertion. Asserts nothing. It reads after the React-rendered control is visible; after a click React has
   * applied the class by then, so the two values are read independently and can disagree when the app is wrong.
   * The control is `''` when neither the light nor the dark switch is offered.
   */
  async readThemeView(): Promise<{ theme: Theme; control: string }> {
    await this.readTheme();
    const classes = (await this.page.locator('html').getAttribute('class')) ?? '';
    const theme = /\bdark\b/.test(classes) ? Theme.Dark : Theme.Light;
    for (const label of [THEME_SWITCH_LABELS[Theme.Light], THEME_SWITCH_LABELS[Theme.Dark]]) {
      if ((await this.navigation.getByRole('button', { name: label, exact: true }).count()) > 0) {
        return { theme, control: label };
      }
    }
    return { theme, control: '' };
  }

  /** No button or link in the navigation offers competition mode, the retired third theme (ADR-0031). */
  async expectNoCompetitionModeControl(): Promise<void> {
    await expect(this.navigation).toBeVisible();
    await expect(
      this.navigation
        .getByRole('button', { name: /competition mode/i })
        .or(this.navigation.getByRole('link', { name: /competition mode/i })),
    ).toHaveCount(0);
  }
}
