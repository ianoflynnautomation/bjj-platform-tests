import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type Page, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import {
  deleteStripeCustomers,
  expectSchema,
  newLocalApiContext,
  signInLocalOrganiser,
  type LocalAccount,
} from '@api/support';
import { requireStripeTestKeys, type StripeTestKeys } from '@shared/config';
import { TIMEOUTS } from '@shared/config/timeouts';
import { GYM_ROUTES } from '@ui/pages/gym/gym.constants';
import { requireJson, type StaffApi } from './class-sessions';
import { closeLocation, LOCATION_ADDRESS } from './late-cancel';
import { type FamilyMember, readFamily } from './my-family';

// A location and a monthly plan for one visitor to join online: with a sign-up fee, with a discount code, or for two
// children. The visitor saves a card in Stripe test mode, so teardown waits briefly for a charge still settling, refunds
// each succeeded payment, cancels and erases the members the join stored and deletes the customer it made at Stripe. A
// charge that does not settle in time is reported as a teardown failure. The invoice, payment, refund and payer records
// stay, and the discount stays inactive: the app has no route that deletes them.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const MEMBER_PATH = '/api/v1/member/admin';
const REFUND_PATH = '/api/v1/billing/admin/payment';
const DISCOUNT_PATH = '/api/v1/billing/admin/discount';
const MY_BILLING_PATH = '/api/v1/me/billing';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const NEEDED_FLAGS = ['Gym', 'Billing', 'MemberApp'] as const;
const PLAN_RECURRING = 'recurring';
const PERIOD_MONTH = 'month';
const MONTHLY_PRICE = 4700;
const SIGN_UP_FEE = 1300;
const DISCOUNT_KIND = 'amount';
const DISCOUNT_AMOUNT = 900;
const MINOR_UNITS = 100;
const TOKEN_LENGTH = 12;
const PAYMENT_SUCCEEDED = 'succeeded';
const MEMBERSHIP_CANCELLED = 'cancelled';
const REFUND_REASON = 'PW test clean-up';
const CHILD_AGES = { min: 7, max: 11 } as const;
const ISO_DATE_LENGTH = 10;
const PAYMENT_PENDING = 'pending';
/** A test-mode charge settled 4.3s after the card was saved (measured 2026-12-30). */
const SETTLE_WAIT_MS = 15_000;
const SETTLE_POLL_MS = 1_000;
/** A new location stays off the flag list until the 30s cache expires. */
const FLAG_WAIT_MS = 41_000;
const FLAG_POLL_MS = 1_000;

const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const planRecordSchema = z.looseObject({
  id: z.string().min(1),
  prices: z.array(z.object({ locationId: z.string(), amount: z.number().int(), currency: z.string() })),
  signUpFee: z.number().int().nullish(),
});
const discountRecordSchema = z.looseObject({
  id: z.string().min(1),
  name: z.string().min(1),
  code: z.string().min(1),
  kind: z.string(),
  value: z.number().int().positive(),
  active: z.boolean(),
  version: z.number(),
});
const discountListSchema = z.array(discountRecordSchema);
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));
const myBillingSchema = z.looseObject({
  payerId: z.string().nullish(),
  paymentMethod: z.string().nullish(),
  invoices: z.array(z.looseObject({ lines: z.array(z.looseObject({ memberId: z.string().nullish() })) })).default([]),
  payments: z.array(z.looseObject({ id: z.string(), amount: z.number(), status: z.string() })).default([]),
});
const membershipsSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string(), version: z.number(), state: z.string() })),
});

type Versioned = z.infer<typeof versionedSchema>;
type MyBilling = z.infer<typeof myBillingSchema>;
type PlanRecord = z.infer<typeof planRecordSchema>;
type DiscountRecord = z.infer<typeof discountRecordSchema>;
type Draft = {
  name: string;
  staffHeaders?: Readonly<Record<string, string>>;
  location?: Versioned;
  planId?: string;
  discountId?: string;
  /** Set once the payment provider has sent the visitor back with a saved card, so a charge is due. */
  cardSaved?: boolean;
};

/** The plan the visitor chooses, and what its own record says the first charge is. */
export type JoinablePlan = Readonly<{
  locationId: string;
  planId: string;
  planName: string;
  /** The plan's price plus its sign-up fee, as the app writes money: "€60.00". */
  firstCharge: string;
}>;

/** A plan with no sign-up fee, and a fixed-amount discount that only that plan can take. */
export type DiscountedPlan = Readonly<{
  locationId: string;
  planId: string;
  planName: string;
  discountName: string;
  discountCode: string;
  /** The plan's price minus the discount's amount, each from its own record, as the app writes money. */
  discountedCharge: string;
}>;

/** A monthly plan a parent joins their two made-up children to. The app has no separate family kind of plan. */
export type FamilyPlan = Readonly<{
  locationId: string;
  planId: string;
  planName: string;
  children: readonly Readonly<{ name: string; dateOfBirth: string }>[];
  /** One line for each child, in the order of `children`, at the price the plan's own record holds. */
  lines: readonly Readonly<{ description: string; amount: string }>[];
  /** The one charge for all of them: the lines' amounts added up. */
  total: string;
}>;

export type OnlineJoin = Readonly<{
  /** Opens a new location and waits until Billing is on there. */
  openLocationWithBilling: () => Promise<void>;
  /** Publishes a monthly plan with a sign-up fee at that location and reads its record back. */
  publishMonthlyPlan: () => Promise<JoinablePlan>;
  /** Publishes a monthly plan with no sign-up fee, creates a discount with a code for it, and reads both back. */
  publishPlanWithDiscount: () => Promise<DiscountedPlan>;
  /** Publishes a monthly plan with no sign-up fee for a parent with two children, and reads its record back. */
  publishFamilyPlan: () => Promise<FamilyPlan>;
  /** The members the visitor pays for or guards, as their own account is told. */
  readFamily: () => Promise<FamilyMember[]>;
}>;

export type OnlineJoinHandle = Readonly<{
  onlineJoin: OnlineJoin;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/**
 * `account` is the visitor who joins, in the browser `page`. Everything created for and by that visitor goes with
 * `remove`.
 */
export async function createOnlineJoin(
  playwright: PlaywrightApi,
  account: LocalAccount,
  page: Page,
): Promise<OnlineJoinHandle> {
  const keys = requireStripeTestKeys();
  const staff = await newLocalApiContext(playwright);
  const draft: Draft = { name: `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}` };
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && new URL(frame.url()).pathname === GYM_ROUTES.joinComplete) draft.cardSaved = true;
  });
  return {
    onlineJoin: {
      openLocationWithBilling: () => openLocation(staff, draft),
      publishMonthlyPlan: () => publishPlanWithFee(staff, draft),
      publishPlanWithDiscount: () => publishDiscountedPlan(staff, draft),
      publishFamilyPlan: () => publishFamilyPlan(staff, draft),
      readFamily: () => readFamily(staff, account),
    },
    remove: () => closeOut({ staff, draft, account, keys }),
  };
}

async function staffApi(staff: APIRequestContext, draft: Draft): Promise<StaffApi> {
  draft.staffHeaders ??= (await signInLocalOrganiser(staff)).authHeaders;
  return { staff, staffHeaders: draft.staffHeaders };
}

async function openLocation(staff: APIRequestContext, draft: Draft): Promise<void> {
  const api = await staffApi(staff, draft);
  const response = await api.staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name: draft.name, address: LOCATION_ADDRESS, timeZone: DUBLIN, currency: CURRENCY_EUR },
  });
  draft.location = expectSchema(versionedSchema, await requireJson(response, `POST ${LOCATION_PATH}`));
  const locationId = draft.location.id;
  await expect
    .poll(
      async () => {
        const flags = await staff.get(FEATURE_LOCATIONS_PATH, { timeout: TIMEOUTS.action });
        const locations = expectSchema(
          featureLocationsSchema,
          await requireJson(flags, `GET ${FEATURE_LOCATIONS_PATH}`),
        );
        return NEEDED_FLAGS.every(flag => locations[locationId]?.[flag] === true);
      },
      {
        message: `${NEEDED_FLAGS.join(', ')} not on at the new location`,
        intervals: [FLAG_POLL_MS],
        timeout: FLAG_WAIT_MS,
      },
    )
    .toBe(true);
}

type PublishedPlan = Readonly<{
  locationId: string;
  record: PlanRecord;
  price: PlanRecord['prices'][number];
}>;

async function publishPlanWithFee(staff: APIRequestContext, draft: Draft): Promise<JoinablePlan> {
  const { locationId, record, price } = await publishPlan(staff, draft, { signUpFee: SIGN_UP_FEE });
  if (!record.signUpFee) throw new Error('the plan record has no sign-up fee');
  return {
    locationId,
    planId: record.id,
    planName: draft.name,
    firstCharge: money(price.amount + record.signUpFee, price.currency),
  };
}

async function publishDiscountedPlan(staff: APIRequestContext, draft: Draft): Promise<DiscountedPlan> {
  const { locationId, record, price } = await publishPlan(staff, draft);
  // With a fee the first charge would not be the price minus the discount.
  if (record.signUpFee) throw new Error('the plan record has a sign-up fee');
  const discount = await createDiscount(await staffApi(staff, draft), draft, record.id);
  return {
    locationId,
    planId: record.id,
    planName: draft.name,
    discountName: discount.name,
    discountCode: discount.code,
    discountedCharge: money(price.amount - discount.value, price.currency),
  };
}

async function publishFamilyPlan(staff: APIRequestContext, draft: Draft): Promise<FamilyPlan> {
  const { locationId, record, price } = await publishPlan(staff, draft);
  // A fee would add lines to the charge that are not a child's period.
  if (record.signUpFee) throw new Error('the plan record has a sign-up fee');
  // Faker's "age" range keeps both well under 18 on any run date.
  const children = ['A', 'B'].map(suffix => ({
    name: `${draft.name} child ${suffix}`,
    dateOfBirth: faker.date
      .birthdate({ mode: 'age', ...CHILD_AGES })
      .toISOString()
      .slice(0, ISO_DATE_LENGTH),
  }));
  return {
    locationId,
    planId: record.id,
    planName: draft.name,
    children,
    lines: children.map(child => ({
      description: `${draft.name} for ${child.name}`,
      amount: money(price.amount, price.currency),
    })),
    total: money(price.amount * children.length, price.currency),
  };
}

function money(minorUnits: number, currency: string): string {
  return new Intl.NumberFormat('en-IE', { style: 'currency', currency }).format(minorUnits / MINOR_UNITS);
}

/** For this test's plan only, so no other join can take it. */
async function createDiscount(api: StaffApi, draft: Draft, planId: string): Promise<DiscountRecord> {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'upper' });
  const created = await api.staff.post(DISCOUNT_PATH, {
    headers: api.staffHeaders,
    data: {
      name: `PW discount ${token}`,
      code: `PW${token}`,
      kind: DISCOUNT_KIND,
      value: DISCOUNT_AMOUNT,
      planIds: [planId],
      active: true,
    },
  });
  draft.discountId = expectSchema(versionedSchema, await requireJson(created, `POST ${DISCOUNT_PATH}`)).id;
  const record = await readDiscount(api, draft.discountId);
  if (record.kind !== DISCOUNT_KIND) throw new Error('the discount record is not a fixed amount');
  return record;
}

/** The app has no route for one discount, so it is found in the list. */
async function readDiscount(api: StaffApi, discountId: string): Promise<DiscountRecord> {
  const response = await api.staff.get(DISCOUNT_PATH, { headers: api.staffHeaders });
  const discounts = expectSchema(discountListSchema, await requireJson(response, `GET ${DISCOUNT_PATH}`));
  const record = discounts.find(item => item.id === discountId);
  if (!record) throw new Error('the discount is not in the list');
  return record;
}

async function deactivateDiscount(api: StaffApi, discountId: string | undefined): Promise<void> {
  if (!discountId) return;
  const { id, ...discount } = await readDiscount(api, discountId);
  const path = `${DISCOUNT_PATH}/${id}`;
  const response = await api.staff.put(path, { headers: api.staffHeaders, data: { ...discount, active: false } });
  await requireJson(response, `PUT ${path}`);
}

async function publishPlan(
  staff: APIRequestContext,
  draft: Draft,
  fee: Readonly<{ signUpFee?: number }> = {},
): Promise<PublishedPlan> {
  if (!draft.location) throw new Error('the location was not created');
  const locationId = draft.location.id;
  const api = await staffApi(staff, draft);
  const created = await api.staff.post(PLAN_PATH, {
    headers: api.staffHeaders,
    data: {
      name: draft.name,
      kind: PLAN_RECURRING,
      locationIds: [locationId],
      prices: [{ locationId, amount: MONTHLY_PRICE, currency: CURRENCY_EUR }],
      period: PERIOD_MONTH,
      ...fee,
      trialDays: 0,
      anyOpenHours: true,
      active: true,
    },
  });
  draft.planId = expectSchema(versionedSchema, await requireJson(created, `POST ${PLAN_PATH}`)).id;
  const record = await readPlan(api, draft.planId);
  const price = record.prices.find(item => item.locationId === locationId);
  if (!price) throw new Error('the plan record has no price at the new location');
  return { locationId, record, price };
}

async function readPlan(api: StaffApi, planId: string): Promise<PlanRecord> {
  const path = `${PLAN_PATH}/${planId}`;
  const response = await api.staff.get(path, { headers: api.staffHeaders });
  return expectSchema(planRecordSchema, await requireJson(response, `GET ${path}`));
}

type CloseOut = Readonly<{ staff: APIRequestContext; draft: Draft; account: LocalAccount; keys: StripeTestKeys }>;

/** The charge is refunded and the member removed before the plan and location. */
async function closeOut({ staff, draft, account, keys }: CloseOut): Promise<void> {
  const problems: unknown[] = [];
  const attempt = async (action: () => Promise<void>): Promise<void> => {
    try {
      await action();
    } catch (error) {
      problems.push(error);
    }
  };
  try {
    if (draft.staffHeaders) {
      const api: StaffApi = { staff, staffHeaders: draft.staffHeaders };
      await attempt(() => removeJoin({ api, account, cardSaved: draft.cardSaved ?? false, attempt }));
      await attempt(() => deactivateDiscount(api, draft.discountId));
      await attempt(() => deactivatePlan(api, draft.planId));
      await attempt(() => closeLocation(api, draft.location));
      await attempt(() => deleteStripeCustomers(keys, account.email));
    }
    if (problems.length > 0) throw new AggregateError(problems, 'online-join teardown failed');
  } finally {
    await staff.dispose();
  }
}

type RemoveJoin = Readonly<{
  api: StaffApi;
  account: LocalAccount;
  cardSaved: boolean;
  attempt: (action: () => Promise<void>) => Promise<void>;
}>;

/** The join is read as the visitor's own billing and family, so it is found however far the test got. */
async function removeJoin({ api, account, cardSaved, attempt }: RemoveJoin): Promise<void> {
  // Nothing until a read succeeds. A failed read is a problem, but the members are still found through the family.
  const latest: { billing?: MyBilling } = {};
  const read = async (): Promise<void> => {
    latest.billing = await readBilling(api.staff, account);
  };
  const settled = (): boolean => latest.billing !== undefined && isSettled(latest.billing, cardSaved);
  await attempt(read);
  if (!settled()) {
    await attempt(() =>
      expect
        .poll(
          async () => {
            // The wait goes on past a failed read, so that a later one can still find the charge to refund.
            await read().catch(() => undefined);
            return settled();
          },
          {
            message:
              `A payment had not settled ${SETTLE_WAIT_MS / 1000}s into teardown, so a charge may be left unrefunded. ` +
              'Check that Stripe Connect events reach the app with a matching webhook secret.',
            intervals: [SETTLE_POLL_MS],
            timeout: SETTLE_WAIT_MS,
          },
        )
        .toBe(true),
    );
  }
  const { payments, invoices } = latest.billing ?? myBillingSchema.parse({});
  for (const payment of payments.filter(item => item.status === PAYMENT_SUCCEEDED)) {
    await attempt(() => refund(api, payment));
  }
  const family: string[] = [];
  await attempt(async () => {
    family.push(...(await readFamily(api.staff, account)).map(member => member.memberId));
  });
  for (const memberId of new Set([...memberIdsOf(invoices), ...family])) {
    await attempt(() => cancelMemberships(api, memberId));
    await attempt(() => eraseMember(api, memberId));
  }
}

/** An account that never joined reads as empty lists. */
async function readBilling(api: APIRequestContext, account: LocalAccount): Promise<MyBilling> {
  const response = await api.get(MY_BILLING_PATH, { headers: { ...account.authHeaders } });
  return expectSchema(myBillingSchema, await requireJson(response, `GET ${MY_BILLING_PATH}`));
}

/** No payment is still pending and, where a card was saved, the charge it was saved for has been made. */
function isSettled({ payments, paymentMethod }: MyBilling, cardSaved: boolean): boolean {
  if (payments.some(payment => payment.status === PAYMENT_PENDING)) return false;
  return payments.length > 0 || !(cardSaved || paymentMethod);
}

function memberIdsOf(invoices: MyBilling['invoices']): string[] {
  return invoices.flatMap(invoice => invoice.lines.flatMap(line => (line.memberId ? [line.memberId] : [])));
}

async function refund(api: StaffApi, payment: Readonly<{ id: string; amount: number }>): Promise<void> {
  const path = `${REFUND_PATH}/${payment.id}/refund`;
  const response = await api.staff.post(path, {
    headers: api.staffHeaders,
    data: { amount: payment.amount, reason: REFUND_REASON },
  });
  await requireJson(response, `POST ${path}`);
}

async function cancelMemberships(api: StaffApi, memberId: string): Promise<void> {
  const listed = await api.staff.get(MEMBERSHIP_PATH, { headers: api.staffHeaders, params: { memberId } });
  const { data } = expectSchema(membershipsSchema, await requireJson(listed, `GET ${MEMBERSHIP_PATH}`));
  for (const membership of data.filter(item => item.state !== MEMBERSHIP_CANCELLED)) {
    const path = `${MEMBERSHIP_PATH}/${membership.id}/cancel`;
    const response = await api.staff.post(path, {
      headers: api.staffHeaders,
      data: { version: membership.version },
    });
    await requireJson(response, `POST ${path}`);
  }
}

async function eraseMember(api: StaffApi, memberId: string): Promise<void> {
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}`);
}

/** The plan is read again first, so the update carries its current version. */
async function deactivatePlan(api: StaffApi, planId: string | undefined): Promise<void> {
  if (!planId) return;
  const { id, ...plan } = await readPlan(api, planId);
  const path = `${PLAN_PATH}/${id}`;
  const response = await api.staff.put(path, { headers: api.staffHeaders, data: { ...plan, active: false } });
  await requireJson(response, `PUT ${path}`);
}
