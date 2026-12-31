import { signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { BILLING_OFF_UI_PROJECT } from '@ui/config/playwright';
import type { GymAccessLogPage } from '@ui/pages/gym/access-log.page';
import type { GymAttendancePage } from '@ui/pages/gym/attendance.page';
import { GymBeltsPage } from '@ui/pages/gym/belts.page';
import type { GymKioskPage } from '@ui/pages/gym/kiosk.page';
import { GymMemberAppPage, type OrganisationBrand } from '@ui/pages/gym/member-app.page';
import { GymMemberBillingPage } from '@ui/pages/gym/member-billing.page';
import { GymMemberPage } from '@ui/pages/gym/member.page';
import { GymBookingsPage } from '@ui/pages/gym/gym.page';
import { GymCardSetupPage } from '@ui/pages/gym/card-setup.page';
import { GymJoinPage } from '@ui/pages/gym/join.page';
import { GymProgressPage } from '@ui/pages/gym/progress.page';
import { GymReadinessPage } from '@ui/pages/gym/readiness.page';
import { GymTrialPage } from '@ui/pages/gym/trial.page';
import { type DeskSale, type DropInSale, GymTillPage } from '@ui/pages/gym/till.page';
import { test as core } from '@ui/fixtures';
import { abortSubmitPosts, ORDER_SUBMIT_ROUTE, SIGN_UP_SUBMIT_ROUTES } from '@ui/fixtures/local-sign-in.fixture';
import { mockFixture } from '@ui/fixtures/mock-fixture';
import { pageFixture } from '@ui/fixtures/page-fixture';
import { type BillingOffLocation, createBillingOffLocation } from '@api/features/organisation/billing-off-location';
import { createCashSale } from './cash-sale';
import { createDeskMember, type DeskMember, hoursCentredAhead } from './desk-member';
import {
  type OwnerAttendance,
  useCoachAttendance,
  useFrontDeskTablet,
  useOwnerAccessLog,
  useOwnerAttendance,
} from './front-desk-tablet';
import { createFreedPlace, type FreedPlace } from './freed-place';
import { createFullClass, type FullClass } from './full-class';
import { createManualMember, type ManualMember } from './manual-member';
import { createMemberGym, type MemberGym } from './member-gym';
import { createMetStripe, type MetStripe } from './met-stripe';
import { useOrganisationBrand } from './organisation-brand';
import { createLateCancel, type LateCancel } from './late-cancel';
import { mockFeatureLocations, mockTrialClasses, mockTrialClassesFailure } from './mocks';
import { createOnlineJoin, type OnlineJoin } from './online-join';
import { createPrivateLesson, type PrivateLesson } from './private-lesson';
import { createSameRank, type SameRank } from './same-rank';
import { createTodayClass, isNearLocationMidnight, MIDNIGHT_MARGIN_MS, type TodayClass } from './today-class';

/** How long a new location can stay off the flag list (`FeatureFlagServiceImpl` cache). */
const FLAG_CACHE_WAIT_MS = 30_000;

/** Stripe's page loading, and the wait for its event to charge the first period. */
const PAYMENT_WAIT_MS = 30_000;

/** A new location, the switch moved and confirmed, and in teardown a restore that may wait out an API restart. */
const BILLING_OFF_FIXTURE_MS = 180_000;

const CLASSES_FOR_NEXT_STRIPE = 3;
const CLASSES_ATTENDED = 1;

export type GymUiFixtures = {
  bookingsPage: GymBookingsPage;
  beltsPage: GymBeltsPage;
  /** A class with one place, and the two members who book it. Removed after the test. Not mocked. */
  fullClass: FullClass;
  /** A one-place class at a new location, and the members who book it and wait for it. Removed after. Not mocked. */
  freedPlace: FreedPlace;
  /** A class and a class pack for `account` at a new location, whose cancellation rule the test sets. Removed after. Not mocked. */
  lateCancel: LateCancel;
  /** A drop-in, its tax rule and a member, sold by a front desk at that location. Removed after the test. Not mocked. */
  cashSale: DropInSale;
  /** The same desk sale, kept so the owner can open that member's billing. Removed after the test. Not mocked. */
  deskSale: DeskSale;
  tillPage: GymTillPage;
  memberBillingPage: GymMemberBillingPage;
  readinessPage: GymReadinessPage;
  /** A member who can meet the next stripe. The test sets the requirement and records the attendances. Removed after. Not mocked. */
  metStripe: MetStripe;
  /** A new location with Billing off there only, and Billing put back afterwards. `@billing-off` only. Not mocked. */
  billingOffLocation: BillingOffLocation;
  /** A member and a monthly plan at `billingOffLocation`. Removed after Billing is back on. Not mocked. */
  manualMember: ManualMember;
  /** A coach, their private-lesson time and a member at `billingOffLocation`. Removed after Billing is back on. Not mocked. */
  privateLesson: PrivateLesson;
  memberPage: GymMemberPage;
  progressPage: GymProgressPage;
  /** A member linked to `account`, with fewer attendances than the next stripe needs once the test records them. Removed after. Not mocked. */
  stripeInProgress: MetStripe;
  /** Two locations and one member. The test records the promotion at the first. Removed after. Not mocked. */
  sameRank: SameRank;
  /** A member linked to `account`. The test joins them to a plan with set hours. Removed after. Not mocked. */
  deskMember: DeskMember;
  /** How far from the moment of joining the plan's hours are centred. At 0 they cover it. */
  planHoursAhead: number;
  memberAppPage: GymMemberAppPage;
  /** `account` as a member of a new location, with everything the phone app lists. Removed after. Not mocked. */
  memberGym: MemberGym;
  /** The organisation's name from the public config, and a logo the config does not have yet. The logo is mocked. */
  organisationBrand: OrganisationBrand;
  /** Whether `deskMember` requires Facility access on, which only a test that reads the access log does. */
  deskNeedsFacilityAccess: boolean;
  /** Makes `deskMember`'s plan a class pack of this many classes. Unset, the plan limits no classes. */
  deskClassesInPlan: number | undefined;
  /** The class list in another browser, signed in as a new coach at BJJ Éire. The login is removed. Not mocked. */
  coachAttendance: GymAttendancePage;
  /** A class with a session today at BJJ Éire. Retired after the test. Not mocked. */
  todayClass: TodayClass;
  /** The class list and a member's profile in another browser, signed in as the owner. */
  ownerAttendance: OwnerAttendance;
  /** A second browser paired as the tablet at BJJ Éire. Revoked after the test. Not mocked. */
  frontDeskTablet: GymKioskPage;
  /** The access log in a third browser, signed in as the owner. */
  ownerAccessLog: GymAccessLogPage;
  trialPage: GymTrialPage;
  joinPage: GymJoinPage;
  cardSetupPage: GymCardSetupPage;
  /** A new location and monthly plan for `account` to join online and pay. Removed after the test. Not mocked. */
  onlineJoin: OnlineJoin;
  /** Which switches each location has on. Mocked. */
  mockFeatureLocations: (body: unknown) => Promise<void>;
  /** The classes open to a trial at a location. Mocked. */
  mockTrialClasses: (body: unknown) => Promise<void>;
  /** The trial classes answer 500 until `mockTrialClasses` is called, which takes over the route. Mocked. */
  mockTrialClassesFailure: () => Promise<void>;
};

export const test = core.extend<GymUiFixtures>({
  bookingsPage: pageFixture(GymBookingsPage),
  beltsPage: pageFixture(GymBeltsPage),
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
  freedPlace: async ({ playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS);
    const created = await createFreedPlace(playwright);
    try {
      await use(created.freedPlace);
    } finally {
      await created.remove();
    }
  },
  lateCancel: async ({ account, playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS);
    const created = await createLateCancel(playwright, account.email);
    try {
      await use(created.lateCancel);
    } finally {
      await created.remove();
    }
  },
  tillPage: pageFixture(GymTillPage),
  memberBillingPage: pageFixture(GymMemberBillingPage),
  readinessPage: pageFixture(GymReadinessPage),
  billingOffLocation: [
    async ({ playwright }, use, testInfo) => {
      // Only that project runs alone, with one worker. Anywhere else the switch would move under other tests.
      if (testInfo.project.name !== BILLING_OFF_UI_PROJECT) {
        throw new Error(
          `billingOffLocation runs only in the ${BILLING_OFF_UI_PROJECT} project (npm run test:billing-off), ` +
            `not ${testInfo.project.name}. Tag the test @billing-off.`,
        );
      }
      const created = await createBillingOffLocation(playwright);
      try {
        await use(created.billingOffLocation);
      } finally {
        await created.remove();
      }
    },
    // Its own budget, so a test that runs out of time still leaves time to put Billing back.
    { timeout: BILLING_OFF_FIXTURE_MS },
  ],
  manualMember: async ({ billingOffLocation }, use) => use(createManualMember(billingOffLocation)),
  privateLesson: async ({ billingOffLocation, playwright }, use) =>
    use(await createPrivateLesson(playwright, billingOffLocation)),
  memberPage: pageFixture(GymMemberPage),
  progressPage: pageFixture(GymProgressPage),
  stripeInProgress: async ({ account, playwright }, use) => {
    const created = await createMetStripe(playwright, {
      classesRequired: CLASSES_FOR_NEXT_STRIPE,
      attendances: CLASSES_ATTENDED,
      memberEmail: account.email,
    });
    try {
      await use(created.metStripe);
    } finally {
      await created.remove();
    }
  },
  planHoursAhead: [0, { option: true }],
  deskNeedsFacilityAccess: [true, { option: true }],
  todayClass: async ({ playwright }, use) => {
    // Near midnight the class waits for the new day, and that wait is part of this test.
    if (isNearLocationMidnight()) test.setTimeout(TIMEOUTS.max + MIDNIGHT_MARGIN_MS);
    const created = await createTodayClass(playwright);
    try {
      await use(created.todayClass);
    } finally {
      await created.remove();
    }
  },
  ownerAttendance: ({ browser, featureFlagOverrides }, use) =>
    useOwnerAttendance({ browser, flags: featureFlagOverrides }, use),
  deskClassesInPlan: [undefined, { option: true }],
  coachAttendance: ({ browser, playwright, featureFlagOverrides }, use) =>
    useCoachAttendance({ browser, playwright, flags: featureFlagOverrides }, use),
  deskMember: async ({ account, planHoursAhead, deskNeedsFacilityAccess, deskClassesInPlan, playwright }, use) => {
    const created = await createDeskMember(playwright, {
      memberEmail: account.email,
      hours: hoursCentredAhead(planHoursAhead),
      needsFacilityAccess: deskNeedsFacilityAccess,
      ...(deskClassesInPlan === undefined ? {} : { classesInPlan: deskClassesInPlan }),
    });
    try {
      await use(created.deskMember);
    } finally {
      await created.remove();
    }
  },
  memberAppPage: pageFixture(GymMemberAppPage),
  memberGym: async ({ account, playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    // Near midnight the classes wait for the new day, and that wait is part of this test too.
    const midnightWait = isNearLocationMidnight() ? MIDNIGHT_MARGIN_MS : 0;
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS + midnightWait);
    const created = await createMemberGym(playwright, account);
    try {
      await use(created.memberGym);
    } finally {
      await created.remove();
    }
  },
  organisationBrand: ({ page, request, baseURL }, use) => useOrganisationBrand({ page, request, baseURL }, use),
  // Depends on the member so that the tablet is revoked before the member is erased.
  frontDeskTablet: ({ browser, playwright, featureFlagOverrides, deskMember }, use) =>
    // The tablet is paired and showing its desk before the test fetches a code.
    useFrontDeskTablet({ browser, playwright, flags: featureFlagOverrides }, `PW tablet ${deskMember.token}`, use),
  ownerAccessLog: ({ browser, featureFlagOverrides }, use) =>
    useOwnerAccessLog({ browser, flags: featureFlagOverrides }, use),
  trialPage: pageFixture(GymTrialPage),
  joinPage: pageFixture(GymJoinPage),
  cardSetupPage: pageFixture(GymCardSetupPage),
  onlineJoin: async ({ account, page, playwright }, use) => {
    // A new location joins the flag cache on its next read, up to 30s, and that wait is part of this test.
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS + PAYMENT_WAIT_MS);
    const created = await createOnlineJoin(playwright, account, page);
    try {
      await use(created.onlineJoin);
    } finally {
      await created.remove();
    }
  },
  mockFeatureLocations: mockFixture(mockFeatureLocations),
  mockTrialClasses: mockFixture(mockTrialClasses),
  mockTrialClassesFailure: mockFixture(mockTrialClassesFailure),
  sameRank: async ({ playwright }, use) => {
    // A new location joins the flag list after the 30s cache. That wait shares this budget with opening the member.
    test.setTimeout(TIMEOUTS.max + FLAG_CACHE_WAIT_MS);
    const created = await createSameRank(playwright);
    try {
      await use(created.sameRank);
    } finally {
      await created.remove();
    }
  },
  metStripe: async ({ playwright }, use) => {
    const created = await createMetStripe(playwright);
    try {
      await use(created.metStripe);
    } finally {
      await created.remove();
    }
  },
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
