import { AccountAdminPage } from '@ui/pages/accounts/account-admin.page';
import { AccountCheckoutCompletePage } from '@ui/pages/accounts/account-checkout-complete.page';
import { AccountCheckoutPage } from '@ui/pages/accounts/account-checkout.page';
import { AccountOrderPage } from '@ui/pages/accounts/account-order.page';
import { AccountOrdersPage } from '@ui/pages/accounts/account-orders.page';
import { AccountDetailsPage } from '@ui/pages/accounts/account-details.page';
import { AccountSignUpStepPage } from '@ui/pages/accounts/account-sign-up-step.page';
import { AccountSignUpsPage } from '@ui/pages/accounts/account-sign-ups.page';
import { AccountSignInPage } from '@ui/pages/accounts/account-sign-in.page';
import { AccountsPage } from '@ui/pages/accounts/accounts.page';
import {
  newLocalApiContext,
  saveAccount,
  signInLocalAccount,
  type LocalAccount,
  type LocalSession,
  withLocalAccount,
} from '@api/support/local-sign-in';
import { requireStripeTestKeys } from '@shared/config';
import { checkoutSessionIdOf, completeCheckoutPayment, releaseCheckoutHold } from '@api/support/stripe-test-mode';
import { SEEDED_ACCOUNT_BUYER, SEEDED_ACCOUNT_MEDALLIST, SEEDED_ACCOUNT_SHOPPER } from './seeded';
import {
  endUnpaidOrderHold,
  listAccountOrderNumbers,
  withOwnProduct,
  withUnpaidAccountOrder,
  type OwnProduct,
  type UnpaidOrder,
} from '@api/support/unpaid-order';
import type { Page } from '@playwright/test';
import { test as core, expect } from '@ui/fixtures';
import { abortSubmitPosts, ORDER_SUBMIT_ROUTE } from '@ui/fixtures/local-sign-in.fixture';
import { ALL_FEATURES_ENABLED } from '@ui/fixtures/feature-flags.fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';
import { OWN_ACCOUNT_API_ROUTE } from '@ui/pages/accounts/accounts.constants';

/** The writes to the account's own record (`PUT` saves it, `DELETE` removes it). */
const ACCOUNT_WRITE_METHODS = ['PUT', 'DELETE'] as const;

/**
 * A session for a seeded account, which is shared by every run: read-only. Like the shared `account` fixture's guard,
 * the page's `PUT` and `DELETE` to `/api/v1/account/me` are aborted and recorded, and the test fails in teardown if
 * the page sent one (deleting the medallist would anonymise its seeded medals until the next reseed). The seeded
 * shopper owns a real order and checkout opens a Stripe payment, so a `POST` to the order route is aborted and
 * recorded the same way. Teardown otherwise only drops the session.
 */
async function useSeededSession(
  page: Page,
  playwright: Parameters<typeof newLocalApiContext>[0],
  email: string,
  use: (session: LocalSession) => Promise<void>,
): Promise<void> {
  const assertNoWrites = await guardSeededWrites(page, email);
  const context = await newLocalApiContext(playwright);
  try {
    await use(await signInLocalAccount(context, email));
  } finally {
    await context.dispose();
  }
  assertNoWrites();
}

/**
 * Aborts and records the writes a UI test must never send for a seeded account (see `useSeededSession`), and returns
 * the check that fails the test if the page sent one. For a test that signs in through the form itself.
 */
async function guardSeededWrites(page: Page, email: string): Promise<() => void> {
  const blockedAccountWrites = await abortSubmitPosts(page, OWN_ACCOUNT_API_ROUTE, ACCOUNT_WRITE_METHODS);
  const blockedOrders = await abortSubmitPosts(page, ORDER_SUBMIT_ROUTE);
  return () => {
    expect(blockedAccountWrites, `a UI test must never save or delete the seeded account ${email}`).toEqual([]);
    expect(blockedOrders, 'a UI test must never submit an order: it opens a Stripe payment').toEqual([]);
  };
}

const STRIPE_CHECKOUT_ORIGIN = 'https://checkout.stripe.com';

/** Runs the action and resolves with the address of the navigation to Stripe's payment page it causes, which is stopped (never loaded). */
export type StripePayment = { addressAfter: (action: () => Promise<void>) => Promise<string> };

/** The order a signed-in test pays for through the page, and Stripe's confirmation of it. */
export type OrderPayment = {
  /** Runs the action that leaves for Stripe's payment page (the order's `POST` goes through) and remembers the session. */
  startPayment: (action: () => Promise<void>) => Promise<void>;
  /** Stripe confirms the started order's payment: the signed event is sent and the shop has answered 2xx. */
  confirmPayment: () => Promise<void>;
  /** The Stripe session id the page left for, which is also what Stripe's return address carries. */
  sessionId: () => string;
};

export type AccountsUiFixtures = {
  /**
   * For `@stripe-paid` specs that place an order through the page: lets the page's order `POST` through (the `account`
   * fixture aborts it), stops the navigation to Stripe, and in teardown ends the order's hold (a confirmed order is left as it is).
   */
  orderPayment: OrderPayment;
  /** The test's own product, published as the organiser (one size, stock 5) and hidden again afterwards. */
  ownProduct: OwnProduct;
  /**
   * A second fresh, saved account that is deleted afterwards. Resolves to what `GET /api/v1/account/orders` lists for it,
   * as order numbers, read when called.
   */
  otherAccountOrderNumbers: () => Promise<string[]>;
  /**
   * For `@stripe-paid` specs: answers every navigation to `checkout.stripe.com` with a 204, so the tab stays on its page
   * (Stripe's bot protection blocks automated tests there) and the address it was sent to can be read.
   */
  stripePayment: StripePayment;
  /**
   * For `@stripe-paid` specs: an order the saved `namedAccount` started with its own token for the test's own product and left
   * unpaid. Its Stripe session is expired in teardown and the product hidden, before the account is deleted.
   */
  unpaidOrder: UnpaidOrder;
  /** For `@stripe-paid` specs: ends `unpaidOrder`'s hold at Stripe, as it would lapse (teardown ends it again harmlessly). */
  endHold: () => Promise<void>;
  accountsPage: AccountsPage;
  accountAdminPage: AccountAdminPage;
  accountSignInPage: AccountSignInPage;
  accountDetailsPage: AccountDetailsPage;
  accountSignUpsPage: AccountSignUpsPage;
  accountSignUpStepPage: AccountSignUpStepPage;
  accountCheckoutPage: AccountCheckoutPage;
  accountCheckoutCompletePage: AccountCheckoutCompletePage;
  accountOrdersPage: AccountOrdersPage;
  accountOrderPage: AccountOrderPage;
  /** The `account` fixture's account with its name saved and no competitor details, as a new account holder has. */
  namedAccount: LocalAccount;
  /** A session for the seeded medallist. Read-only: a `PUT` or `DELETE` of the account is aborted and fails the test. */
  medallistSession: LocalSession;
  /** A session for the seeded shopper. Read-only like `medallistSession`, and an order `POST` is aborted too. */
  shopperSession: LocalSession;
  /** A session for the seeded buyer (the second shopper). Read-only like `shopperSession`. */
  buyerSession: LocalSession;
  /**
   * Guards the seeded shopper like `shopperSession` but signs nothing in: for a test that types the email into the
   * sign-in form. Resolves to the shopper's email. Aborted writes fail the test in teardown.
   */
  guardedShopper: string;
};

export const test = core.extend<AccountsUiFixtures>({
  accountsPage: pageFixture(AccountsPage),
  accountAdminPage: pageFixture(AccountAdminPage),
  accountSignInPage: pageFixture(AccountSignInPage),
  accountDetailsPage: pageFixture(AccountDetailsPage),
  accountSignUpsPage: pageFixture(AccountSignUpsPage),
  accountSignUpStepPage: pageFixture(AccountSignUpStepPage),
  accountCheckoutPage: pageFixture(AccountCheckoutPage),
  accountCheckoutCompletePage: pageFixture(AccountCheckoutCompletePage),
  accountOrdersPage: pageFixture(AccountOrdersPage),
  accountOrderPage: pageFixture(AccountOrderPage),
  stripePayment: async ({ page }, use) => {
    await page.route(`${STRIPE_CHECKOUT_ORIGIN}/**`, route => route.fulfill({ status: 204 }));
    await use({
      addressAfter: async action => {
        const [request] = await Promise.all([
          page.waitForRequest(request => request.url().startsWith(`${STRIPE_CHECKOUT_ORIGIN}/`)),
          action(),
        ]);
        return request.url();
      },
    });
  },
  ownProduct: async ({ playwright }, use) => {
    await withOwnProduct(playwright, use);
  },
  otherAccountOrderNumbers: async ({ playwright }, use) => {
    await withLocalAccount(playwright, undefined, async other => {
      const context = await newLocalApiContext(playwright);
      try {
        await saveAccount(context, other);
        await use(() => listAccountOrderNumbers(context, other.token));
      } finally {
        await context.dispose();
      }
    });
  },
  orderPayment: async ({ page, playwright, namedAccount, stripePayment }, use) => {
    void stripePayment; // its route keeps the tab off Stripe's page
    // `namedAccount` is listed so its guard (which aborts an order `POST`) is registered first; this later route wins.
    void namedAccount;
    await page.route(ORDER_SUBMIT_ROUTE, route =>
      route.request().method() === 'POST' ? route.continue() : route.fallback(),
    );
    const keys = requireStripeTestKeys();
    let started: string | undefined;
    const sessionId = (): string => {
      if (started === undefined) throw new Error('The page has not left for Stripe.');
      return started;
    };
    const api = await newLocalApiContext(playwright);
    try {
      await use({
        sessionId,
        startPayment: async action => {
          // The order's answer is awaited with the click: a failed start reads as a clear error, not a timeout.
          const stripeAddress = page
            .waitForRequest(request => request.url().startsWith(`${STRIPE_CHECKOUT_ORIGIN}/`))
            .then(request => request.url());
          stripeAddress.catch(() => undefined);
          const [answer] = await Promise.all([
            page.waitForResponse(
              response => ORDER_SUBMIT_ROUTE.test(response.url()) && response.request().method() === 'POST',
            ),
            action(),
          ]);
          if (!answer.ok())
            throw new Error(
              `Order POST → ${answer.status()}: Stripe session creation failed (environment), not a test defect`,
            );
          started = checkoutSessionIdOf(await stripeAddress);
        },
        confirmPayment: async () => {
          await completeCheckoutPayment(api, keys, sessionId());
        },
      });
    } finally {
      try {
        // Always: the expired event leaves a confirmed order as it is (the shop only expires an order awaiting payment).
        if (started !== undefined) await releaseCheckoutHold(api, keys, started);
      } finally {
        await api.dispose();
      }
    }
  },
  endHold: async ({ unpaidOrder, playwright }, use) => {
    await use(() => endUnpaidOrderHold(playwright, unpaidOrder));
  },
  unpaidOrder: async ({ namedAccount, playwright }, use) => {
    // The account is saved first: an order placed by an account that is not saved has no account id to link to.
    await withUnpaidAccountOrder(
      playwright,
      { email: namedAccount.email, accessToken: namedAccount.session.accessToken },
      use,
    );
  },
  namedAccount: async ({ account, playwright }, use) => {
    const context = await newLocalApiContext(playwright);
    try {
      await saveAccount(context, account);
    } finally {
      await context.dispose();
    }
    await use(account);
  },
  medallistSession: async ({ page, playwright }, use) => {
    await useSeededSession(page, playwright, SEEDED_ACCOUNT_MEDALLIST.email, use);
  },
  shopperSession: async ({ page, playwright }, use) => {
    await useSeededSession(page, playwright, SEEDED_ACCOUNT_SHOPPER.email, use);
  },
  buyerSession: async ({ page, playwright }, use) => {
    await useSeededSession(page, playwright, SEEDED_ACCOUNT_BUYER.email, use);
  },
  guardedShopper: async ({ page }, use) => {
    const assertNoWrites = await guardSeededWrites(page, SEEDED_ACCOUNT_SHOPPER.email);
    await use(SEEDED_ACCOUNT_SHOPPER.email);
    assertNoWrites();
  },
});

/**
 * Option values every accounts spec runs with — each of them calls
 * `test.use(accountsTestConfig)`. The account exists while `Competitions` or `Merch` is on, so both are
 * pinned on in the browser: the header's account entry and every account page never depend on the environment's
 * flag fetch. A spec about one flag alone narrows `featureFlagOverrides` in its own file.
 */
export const accountsTestConfig: Parameters<typeof test.use>[0] = {
  featureFlagOverrides: { ...ALL_FEATURES_ENABLED, Competitions: true, Merch: true },
};

export { expect };
