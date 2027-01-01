// spec: specs/features/layout.md
// seed: tests/agents/seed.spec.ts
import { expect, test } from '@ui/fixtures';
import { getServedOrganisation } from '@api/features/platform/platform.service';
import { featureSwitchedOnGiven } from '@api/support';
import { gotoAppShell } from '@ui/support';
import { squash } from '@squash/annotations';

const CARD_TEST_IDS = {
  card: 'bjjeire-competitions-featured-card',
  placeholder: 'bjjeire-competition-card-placeholder',
} as const;
const FAVICON_PATH = '/favicon.svg';
const SHARE_IMAGE_PATH = '/og-image.png';

test.describe('Site assets UI acceptance', { tag: ['@layout', '@ui', '@desktop', '@squash'] }, () => {
  test(
    "visitor should get the site's fonts from the site itself",
    {
      tag: '@acceptance',
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ page }) => {
      const fontOrigins: string[] = [];

      await test.step('Given a visitor with an empty cache', () => {
        // Every test has its own browser context, so nothing is cached.
        page.on('request', request => {
          if (request.resourceType() === 'font') fontOrigins.push(new URL(request.url()).origin);
        });
      });

      await test.step('When they open the default page and the page has finished loading', async () => {
        await gotoAppShell(page, '/');
        await page.waitForLoadState('load');
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
      });

      await test.step('Then at least one font file was requested', async () => {
        await expect.poll(() => fontOrigins.length).toBeGreaterThan(0);
      });

      await test.step("And every font request went to the site's own origin", () => {
        expect([...new Set(fontOrigins)]).toEqual([new URL(page.url()).origin]);
      });
    },
  );

  test.describe('with competitions on', () => {
    const givenCompetitionsSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      'visitor should see a neutral placeholder on a competition card when the organisation has no logo',
      {
        tag: ['@acceptance', '@competitions-on'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ page, request }) => {
        await test.step("Given the stack's `/config.json` has an empty `logoUrl` and an upcoming competition is seeded", async () => {
          givenCompetitionsSwitchedOn();
          expect((await getServedOrganisation(request)).logoUrl, 'this stack has a logo set').toBe('');
        });

        await test.step('When the visitor opens Competitions', async () => {
          await gotoAppShell(page, '/competitions');
        });

        await test.step('Then each featured card shows the placeholder and no image', async () => {
          const cards = page.getByTestId(CARD_TEST_IDS.card);
          await expect(cards.first()).toBeVisible();
          // Counted as "cards without a placeholder", so a competition another test publishes meanwhile changes nothing.
          await expect(cards.filter({ hasNot: page.getByTestId(CARD_TEST_IDS.placeholder) })).toHaveCount(0);
          await expect(cards.first().getByTestId(CARD_TEST_IDS.placeholder)).toBeVisible();
          await expect(cards.locator('img')).toHaveCount(0);
        });

        await test.step("And the page's icon link points at `/favicon.svg` and `og:image` at `/og-image.png`, and both answer 200", async () => {
          await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', FAVICON_PATH);
          await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
            'content',
            new URL(SHARE_IMAGE_PATH, page.url()).href,
          );
          for (const path of [FAVICON_PATH, SHARE_IMAGE_PATH]) {
            const response = await request.get(new URL(path, page.url()).href);
            expect(response.status(), path).toBe(200);
            // The site answers an unknown file with its HTML page and 200, so the status alone proves nothing.
            expect(response.headers()['content-type'], path).toMatch(/^image\//);
          }
        });
      },
    );
  });
});
