import { signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { GymMemberBillingPage } from '@ui/pages/gym/member-billing.page';
import { GymBookingsPage } from '@ui/pages/gym/gym.page';
import { type DeskSale, type DropInSale, GymTillPage } from '@ui/pages/gym/till.page';
import { test as core } from '@ui/fixtures';
import { abortSubmitPosts, ORDER_SUBMIT_ROUTE, SIGN_UP_SUBMIT_ROUTES } from '@ui/fixtures/local-sign-in.fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';
import { createCashSale } from './cash-sale';
import { createFullClass, type FullClass } from './full-class';

export type GymUiFixtures = {
  bookingsPage: GymBookingsPage;
  /** A class with one place, and the two members who book it. Removed after the test. Not mocked. */
  fullClass: FullClass;
  /** A drop-in, its tax rule and a member, sold by a front desk at that location. Removed after the test. Not mocked. */
  cashSale: DropInSale;
  /** The same desk sale, kept so the owner can open that member's billing. Removed after the test. Not mocked. */
  deskSale: DeskSale;
  tillPage: GymTillPage;
  memberBillingPage: GymMemberBillingPage;
};

export const test = core.extend<GymUiFixtures>({
  bookingsPage: pageFixture(GymBookingsPage),
  fullClass: async ({ page, playwright }, use) => {
    const blockedSignUps = await abortSubmitPosts(page, SIGN_UP_SUBMIT_ROUTES);
    const blockedOrders = await abortSubmitPosts(page, ORDER_SUBMIT_ROUTE);
    const created = await createFullClass(playwright);
    try {
      await use(created.fullClass);
    } finally {
      await created.remove();
      if (blockedSignUps.length > 0) {
        throw new Error('a UI test must never submit a sign-up: it takes a seeded place for good');
      }
      if (blockedOrders.length > 0) {
        throw new Error('a UI test must never submit an order: it opens a Stripe payment');
      }
    }
  },
  tillPage: pageFixture(GymTillPage),
  memberBillingPage: pageFixture(GymMemberBillingPage),
  cashSale: async ({ page, playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    test.setTimeout(TIMEOUTS.max);
    const blockedSignUps = await abortSubmitPosts(page, SIGN_UP_SUBMIT_ROUTES);
    const blockedOrders = await abortSubmitPosts(page, ORDER_SUBMIT_ROUTE);
    const created = await createCashSale(playwright);
    try {
      await signInLocalOrganiser(page.context().request, created.frontDeskEmail);
      await use(created.cashSale);
    } finally {
      await created.remove();
      if (blockedSignUps.length > 0) {
        throw new Error('a UI test must never submit a sign-up: it takes a seeded place for good');
      }
      if (blockedOrders.length > 0) {
        throw new Error('a UI test must never submit an order: it opens a Stripe payment');
      }
    }
  },
  deskSale: async ({ page, playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    test.setTimeout(TIMEOUTS.max);
    const blockedSignUps = await abortSubmitPosts(page, SIGN_UP_SUBMIT_ROUTES);
    const blockedOrders = await abortSubmitPosts(page, ORDER_SUBMIT_ROUTE);
    const created = await createCashSale(playwright);
    try {
      await signInLocalOrganiser(page.context().request, created.frontDeskEmail);
      await use({
        ...created.cashSale,
        memberId: created.memberId,
        receiptAddress: created.receiptAddress,
        paidAmount: created.paidAmount,
      });
    } finally {
      await created.remove();
      if (blockedSignUps.length > 0) {
        throw new Error('a UI test must never submit a sign-up: it takes a seeded place for good');
      }
      if (blockedOrders.length > 0) {
        throw new Error('a UI test must never submit an order: it opens a Stripe payment');
      }
    }
  },
});

/** Option values every gym spec runs with. Empty until the feature needs one for all of its specs. */
export const gymTestConfig: Parameters<typeof test.use>[0] = {};

export { expect } from '@ui/fixtures';
