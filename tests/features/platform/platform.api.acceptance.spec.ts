// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from '@api/fixtures';
import { getAppPage } from '@api/features/platform/platform.service';
import { requestStaffProfile } from '@api/features/platform/staff-profile.service';
import { expectProblem, getSitemapPaths, ProblemType, signInLocalAccount } from '@api/support';
import { SEEDED_MEDALLIST } from './seeded';

const LIVE_PAGES = ['/', '/competitions', '/shop'];
const UNLISTED_ADDRESS_PREFIXES = ['/about', '/unavailable', '/gyms', '/events', '/stores', '/directory-closed'];

test.describe('Platform API acceptance', { tag: ['@platform', '@api'] }, () => {
  test(
    'client should find only live pages in the site map and noindex on the closure page',
    { tag: '@acceptance' },
    async ({ request }) => {
      const paths = await test.step('When a client requests the site map from the app', () => getSitemapPaths(request));

      const [closurePage, oldAddress] =
        await test.step('And requests `/directory-closed` and `/gyms` from the app host', () =>
          Promise.all([getAppPage(request, '/directory-closed'), getAppPage(request, '/gyms')]));

      await test.step('Then the site map lists exactly the home page, Competitions and Shop', () => {
        expect([...paths].sort()).toEqual([...LIVE_PAGES].sort());
      });

      await test.step('And it lists no `/about`, `/unavailable`, `/gyms`, `/events`, `/stores` or `/directory-closed` address', () => {
        const retired = paths.filter(path =>
          UNLISTED_ADDRESS_PREFIXES.some(prefix => path === prefix || path.startsWith(`${prefix}/`)),
        );
        expect(retired).toEqual([]);
      });

      await test.step('And both responses carry `X-Robots-Tag: noindex`', () => {
        expect(closurePage.headers()['x-robots-tag']).toBe('noindex');
        expect(oldAddress.headers()['x-robots-tag']).toBe('noindex');
      });
    },
  );

  test.describe('with the athlete sign-in', () => {
    test.use({ requestAuth: 'none' });

    test(
      "client should be refused the staff profile with an account holder's token",
      { tag: ['@acceptance', '@local-sign-in'] },
      async ({ request }) => {
        const { accessToken } =
          await test.step('Given the seeded medallist account is signed in with the athlete sign-in', () =>
            signInLocalAccount(request, SEEDED_MEDALLIST.email));

        const response = await test.step('When a client with their token calls `GET /api/v1/staff/me`', () =>
          requestStaffProfile(request, accessToken));

        await test.step('Then the call is refused 403 as a problem response', async () => {
          await expectProblem(response, 403, ProblemType.Forbidden);
        });
      },
    );
  });
});
