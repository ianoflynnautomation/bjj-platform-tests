// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { getServedOrganisation } from '@api/features/platform/platform.service';
import { featureSwitchedOnGiven } from '@api/support';
import { ABOUT, COMPETITIONS, PLATFORM_NAV_LINK_NAMES, UNAVAILABLE } from '@ui/pages/platform/platform.constants';
import { test, platformTestConfig } from './fixtures';

// `#9140` reads its oracle from the stack's own `/config.json`; `#9186` (platform-rename) checks the same chrome
// against the environment profile instead, so a rename that changed both would still be caught there.
test.use(platformTestConfig);

test.describe('Platform organisation UI acceptance', { tag: ['@platform', '@ui', '@desktop'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

  test(
    "visitor should see the organisation's name in the header and its contact email in the footer",
    { tag: ['@acceptance', '@competitions-on'] },
    async ({ platformPage, request }) => {
      const organisation = await getServedOrganisation(request);

      await test.step('Given competitions are switched on', () => {
        givenSwitchedOn();
      });

      await test.step('When a visitor opens the home page', async () => {
        await platformPage.openHome();
      });

      await test.step("Then the header shows the organisation's name", async () => {
        await platformPage.expectHeaderOrganisationName(organisation.name);
      });

      await test.step('And, when no logo is set, the header shows that name and no logo image', async () => {
        if (organisation.logoUrl === '') {
          await platformPage.expectHeaderWithoutLogoImage();
        }
      });

      await test.step("And the footer offers the organisation's contact email as a mailto link", async () => {
        await platformPage.expectFooterContactEmail(organisation.contactEmail);
      });

      await test.step("And the document title contains the organisation's name", async () => {
        await platformPage.expectTitleContains(organisation.name);
      });
    },
  );

  test(
    'visitor should leave `/about` the same way as an unknown address',
    { tag: ['@acceptance', '@competitions-on'] },
    async ({ platformPage }) => {
      await test.step('Given competitions are switched on', () => {
        givenSwitchedOn();
      });

      await test.step('When a visitor opens `/about`', async () => {
        await platformPage.openAbout();
      });

      await test.step('Then the address is `/competitions`', async () => {
        await platformPage.expectAddress(COMPETITIONS.route);
      });

      await test.step('And no About page is shown', async () => {
        await platformPage.expectNoAboutPage();
      });
    },
  );

  // `#9163`: the browser pins both flags off, so every address lands on the unavailable page. No API flag is needed.
  test.describe('with competitions and merch both switched off', () => {
    test.use({ featureFlagOverrides: { Competitions: false, Merch: false } });

    test(
      'visitor should see that the site is unavailable when competitions and the shop are both off',
      { tag: ['@acceptance'] },
      async ({ platformPage }) => {
        await test.step('Given competitions and merch are both switched off', () => {
          test
            .info()
            .annotations.push({ type: 'flags', description: 'Competitions and Merch pinned off in the browser' });
        });

        await test.step('When a visitor opens `/`', async () => {
          await platformPage.openHome();
        });

        await test.step('Then the address is `/unavailable`', async () => {
          await platformPage.expectAddress(UNAVAILABLE.route);
        });

        await test.step('And the page says the site is unavailable', async () => {
          await platformPage.expectUnavailablePage();
        });

        await test.step('And it tells no organisation story', async () => {
          await platformPage.expectNoOrganisationStory();
        });

        await test.step('And the header offers no About link', async () => {
          await platformPage.expectNavigationWithoutLink(ABOUT.heading);
        });
      },
    );
  });

  // `#9163`: the browser overrides no flag, because an override would win over the failed request.
  test.describe('when the list of switches cannot be loaded', () => {
    test.use({ featureFlagOverrides: {} });

    test(
      'visitor should see that the site is unavailable when the list of switches cannot be loaded',
      { tag: ['@acceptance'] },
      async ({ platformPage, mockServerError }) => {
        await test.step('Given the list of switches cannot be loaded', async () => {
          await mockServerError();
        });

        await test.step('When a visitor opens the home page', async () => {
          await platformPage.openHomeWithFailedSwitchList();
        });

        await test.step('Then the page says the site is unavailable', async () => {
          await platformPage.expectUnavailablePage();
        });

        await test.step('And the header offers neither Competitions nor Shop', async () => {
          for (const name of PLATFORM_NAV_LINK_NAMES) {
            await platformPage.expectNavigationWithoutLink(name);
          }
        });
      },
    );
  });
});
