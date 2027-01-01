// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { expect, test } from '@ui/fixtures';
import { ADMIN_NAV_LINK, RETIRED_THEME_VALUE, THEME_SWITCH_LABELS, Theme } from '@ui/pages/sections/header.constants';
import { gotoAppShell, LOCAL_ACCOUNT_SESSION_KEY, seedLocalSession } from '@ui/support';
import { squash } from '@squash/annotations';

/** Roots of the signed-in account page and the admin overview; neither is there on a sign-in form. */
const SIGNED_IN_PAGES = { account: 'competitor-profile-page', admin: 'admin-overview' } as const;

test.describe('Theme UI acceptance', { tag: ['@layout', '@theme', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'visitor should see the site in dark mode by default',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      await test.step('When a visitor opens Competitions', async () => {
        await gotoAppShell(page, '/competitions');
      });

      await test.step('Then the site is in dark mode', async () => {
        await headerSection.expectTheme(Theme.Dark);
      });
    },
  );

  test(
    'visitor should keep light mode after reloading the page',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      await test.step('Given a visitor has switched to light mode', async () => {
        await gotoAppShell(page, '/competitions');
        await headerSection.switchTheme(Theme.Light);
      });

      await test.step('When the visitor reloads the page', async () => {
        await page.reload();
      });

      await test.step('Then the site is still in light mode', async () => {
        await headerSection.expectTheme(Theme.Light);
      });
    },
  );

  test(
    'visitor who never chose a theme should keep following their device',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      let firstVisitTheme: Theme | undefined;

      await test.step('Given a visitor with no saved theme and a device set to dark', async () => {
        await page.emulateMedia({ colorScheme: 'dark' });
      });

      await test.step('When they open the site, then set the device to light and open the site again', async () => {
        await gotoAppShell(page, '/competitions');
        firstVisitTheme = await headerSection.readTheme();
        await page.emulateMedia({ colorScheme: 'light' });
        await gotoAppShell(page, '/competitions');
      });

      await test.step('Then the first visit is in dark mode', () => {
        expect(firstVisitTheme).toBe(Theme.Dark);
      });

      await test.step('And the second visit is in light mode', async () => {
        await headerSection.expectTheme(Theme.Light);
      });
    },
  );

  test(
    'visitor should switch between light and dark with the theme control',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      let afterLight: { theme: Theme; control: string } | undefined;
      let afterDark: { theme: Theme; control: string } | undefined;

      await test.step('Given a visitor on the default page in dark mode', async () => {
        await gotoAppShell(page, '/competitions');
        await headerSection.expectTheme(Theme.Dark);
      });

      await test.step('When they select "Switch to light mode"', async () => {
        await headerSection.switchTheme(Theme.Light);
        afterLight = await headerSection.readThemeView();
      });

      await test.step('And then select "Switch to dark mode"', async () => {
        await headerSection.switchTheme(Theme.Dark);
        afterDark = await headerSection.readThemeView();
      });

      await test.step('Then the page is in light mode and the control reads "Switch to dark mode"', () => {
        expect(afterLight).toEqual({ theme: Theme.Light, control: THEME_SWITCH_LABELS[Theme.Dark] });
      });

      await test.step('And then the page is back in dark mode and the control reads "Switch to light mode"', () => {
        expect(afterDark).toEqual({ theme: Theme.Dark, control: THEME_SWITCH_LABELS[Theme.Light] });
      });

      await test.step('And no control offers competition mode', async () => {
        await headerSection.expectNoCompetitionModeControl();
      });
    },
  );

  test(
    'visitor who chose competition mode should see dark mode after the change',
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'approved', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection }) => {
      await test.step('Given a browser whose saved theme is competition mode', async () => {
        // A light device, so dark can only come from the saved choice and not from the device setting.
        await page.emulateMedia({ colorScheme: 'light' });
        await headerSection.saveThemeBeforeVisit(RETIRED_THEME_VALUE);
      });

      await test.step('When the visitor opens the site', async () => {
        await gotoAppShell(page, '/competitions');
      });

      await test.step('Then the page is in dark mode and no competition class is set', async () => {
        await headerSection.expectTheme(Theme.Dark);
      });

      await test.step('And after a reload it is still dark mode', async () => {
        await page.reload();
        await headerSection.expectTheme(Theme.Dark);
      });
    },
  );

  test(
    'visitor should keep their theme when moving between public, account and admin pages',
    {
      tag: ['@acceptance', '@local-sign-in', '@competitions-or-merch-on'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ page, headerSection, account, organiser: _organiser }) => {
      const themes: Record<string, Theme> = {};

      await test.step('Given a visitor in light mode on the default page', async () => {
        // Signed in to an account and as the organiser, so the real account and admin pages open, not their sign-in forms.
        await seedLocalSession(page, LOCAL_ACCOUNT_SESSION_KEY, account.session);
        await gotoAppShell(page, '/');
        await headerSection.switchTheme(Theme.Light);
      });

      await test.step('When they open the account area and then the admin area', async () => {
        await headerSection.openAccount();
        await page.getByTestId(SIGNED_IN_PAGES.account).waitFor();
        themes['account'] = (await headerSection.readThemeView()).theme;
        await gotoAppShell(page, ADMIN_NAV_LINK.path);
        await page.getByTestId(SIGNED_IN_PAGES.admin).waitFor();
        themes['admin'] = (await headerSection.readThemeView()).theme;
      });

      await test.step('Then each page is in light mode', () => {
        expect(themes).toEqual({ account: Theme.Light, admin: Theme.Light });
      });
    },
  );
});
