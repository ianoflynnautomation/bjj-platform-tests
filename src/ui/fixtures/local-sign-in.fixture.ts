import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  withLocalAccount,
  signInLocalOrganiser,
  type AccountProfileOptions,
  type LocalAccount,
  type LocalOrganiser,
} from '@api/support/local-sign-in';

/** The two requests that take a place or open payment. No UI test may send them (data policy rule 5). */
export const SIGN_UP_SUBMIT_ROUTES = /\/api\/v[12]\/registration(?:\/[^/?]+\/checkout)?(?:\?|$)/i;

/** The request that creates a merch order and opens Stripe payment (`POST /api/v1/order`). No UI test may send it (data policy rule 5), except a `@stripe-paid` spec, which takes `shopPayment` and ends the hold in teardown. */
export const ORDER_SUBMIT_ROUTE = /\/api\/v[12]\/order(?:\?|$)/i;

/**
 * Aborts every request to `routes` on this page whose method is in `methods` (POST by default) and returns what the
 * page tried to send, as `<METHOD> <url>`, so the test can fail if any was sent. Other methods on the route pass through.
 */
export async function abortSubmitPosts(
  page: Page,
  routes: RegExp,
  methods: readonly string[] = ['POST'],
): Promise<string[]> {
  const blocked: string[] = [];
  await page.route(routes, async route => {
    const request = route.request();
    if (!methods.includes(request.method())) return route.fallback();
    blocked.push(`${request.method()} ${request.url()}`);
    return route.abort();
  });
  return blocked;
}

export type LocalSignInUiFixtures = {
  /**
   * An account the test owns, for `@local-sign-in` specs: a fresh `pw-<token>@example.test` account signed in through the
   * stack's local route, with its name and competitor details saved from `accountProfile`, deleted after the test (rule 5
   * of the data policy). The browser is not signed in: seed `account.session` (the page object's `startSignedIn`) or sign
   * in through the form. Creates no sign-up.
   */
  account: LocalAccount;
  /**
   * The earliest-created non-removed owner (`StaffSessionServiceImpl.localSignIn`), signed in through the stack's local
   * route on the browser context: the staff refresh cookie is in the browser, so the admin screens open signed in. Owns
   * no record. It shares the browser's one cookie jar with a feature's `manager`/`frontDesk` fixtures, so use only one of
   * them in a test.
   */
  organiser: LocalOrganiser;
};

export type LocalSignInUiOptions = {
  /** Save this name and competitor details for `account`; `undefined` signs in without saving. */
  accountProfile: AccountProfileOptions | undefined;
};

type PlaywrightApi = Parameters<typeof withLocalAccount>[0];

/**
 * The `account` fixture body. Guard: a sign-up takes a seeded place that cannot be given back (data policy rule 5), and
 * an order opens a Stripe payment, so every test that holds an account has POSTs to the sign-up, sign-up checkout and
 * order routes aborted, and fails if the page tried to send one.
 */
export async function useLocalAccount(
  page: Page,
  playwright: PlaywrightApi,
  profile: AccountProfileOptions | undefined,
  use: (account: LocalAccount) => Promise<void>,
): Promise<void> {
  const blockedSignUps = await abortSubmitPosts(page, SIGN_UP_SUBMIT_ROUTES);
  const blockedOrders = await abortSubmitPosts(page, ORDER_SUBMIT_ROUTE);
  await withLocalAccount(playwright, profile, async account => {
    await use(account);
    expect(blockedSignUps, 'a UI test must never submit a sign-up: it takes a seeded place for good').toEqual([]);
    expect(blockedOrders, 'a UI test must never submit an order: it opens a Stripe payment').toEqual([]);
  });
}

/**
 * The `organiser` fixture body: signs in as the earliest-created non-removed owner on the browser context's own request context, so the
 * `bjj_staff_refresh` cookie is already in the browser and the SPA restores the session from it on load. Nothing is
 * seeded into storage.
 */
export async function useLocalOrganiser(page: Page, use: (organiser: LocalOrganiser) => Promise<void>): Promise<void> {
  await use(await signInLocalOrganiser(page.context().request));
}
