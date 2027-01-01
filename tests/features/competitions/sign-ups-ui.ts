import type { Page } from '@playwright/test';
import { checkoutSessionIdOf, type LocalAccount, type newLocalApiContext } from '@api/support';
import { signUpCheckoutSchema } from '@api/features/competitions/sign-up.service';
import { SIGN_UP_SUBMIT_ROUTES } from '@ui/fixtures/local-sign-in.fixture';
import type { OwnCompetition } from './own-competition';
import { useSignUps, type SignUps, type StartedSignUp } from './sign-ups';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

type BrowserSignUpDeps = Readonly<{
  page: Page;
  playwright: PlaywrightApi;
  competition: OwnCompetition;
  competitor: LocalAccount;
}>;

const STRIPE_CHECKOUT_ORIGIN = 'https://checkout.stripe.com';

export type SignUpsInBrowser = SignUps & {
  /** Waits for the page's next navigation to Stripe's payment page. Call it before the action that leaves. The page never loads. */
  nextStripeAddress: () => Promise<string>;
  /** The sign-up the page started most recently. */
  lastStarted: () => StartedSignUp;
};

/**
 * `useSignUps` for a browser. The `account` fixture aborts every sign-up the page sends; this lets through the ones for the
 * test's own competition, records them for teardown, and stops every navigation to Stripe's page.
 */
export async function useSignUpsInBrowser(
  { page, playwright, competition, competitor }: BrowserSignUpDeps,
  use: (signUps: SignUpsInBrowser) => Promise<void>,
): Promise<void> {
  await useSignUps(playwright, competition, competitor, async (signUps, track) => {
    let last: StartedSignUp | undefined;

    // 204 leaves the tab on the page it was on.
    await page.route(`${STRIPE_CHECKOUT_ORIGIN}/**`, route => route.fulfill({ status: 204 }));
    await page.route(SIGN_UP_SUBMIT_ROUTES, async route => {
      const request = route.request();
      const resumesOwn = last !== undefined && request.url().includes(`/${last.registrationId}/checkout`);
      const startsOwn = request.postData()?.includes(competition.id) === true;
      if (request.method() !== 'POST' || !(resumesOwn || startsOwn)) return route.fallback();
      const response = await route.fetch();
      if (startsOwn && response.ok()) {
        const answer = signUpCheckoutSchema.safeParse(await response.json());
        if (answer.success) {
          last = {
            registrationId: answer.data.registrationId,
            sessionId: checkoutSessionIdOf(answer.data.checkoutUrl),
          };
          track(last);
        }
      }
      return route.fulfill({ response });
    });

    await use({
      ...signUps,
      nextStripeAddress: async () =>
        (await page.waitForRequest(request => request.url().startsWith(`${STRIPE_CHECKOUT_ORIGIN}/`))).url(),
      lastStarted: () => {
        if (last === undefined) throw new Error('The page has not started a sign-up.');
        return last;
      },
    });
  });
}
