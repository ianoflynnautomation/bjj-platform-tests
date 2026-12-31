import { faker } from '@faker-js/faker';
import { z } from 'zod';
import { expectSchema } from '@api/support';
import type { BillingOffLocation } from '@api/features/organisation/billing-off-location';
import { requireJson } from './class-sessions';
import { dublinToday } from './full-class';

// A member staff add on a monthly plan at a location with Billing off. The app has no page that adds a member, so it
// goes through the staff API. The member is erased and the plan switched off afterwards; the payment record stays.

const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const MEMBER_PATH = '/api/v1/member/admin';

const PLAN_RECURRING = 'recurring';
const PERIOD_MONTH = 'month';
const MONTHLY_PRICE = 4700;
const MINOR_UNITS = 100;
const MEMBERSHIP_CANCELLED = 'cancelled';
const TOKEN_LENGTH = 12;

const idSchema = z.object({ id: z.string().min(1) });
const planRecordSchema = z.looseObject({
  id: z.string().min(1),
  prices: z.array(z.object({ locationId: z.string(), amount: z.number().int(), currency: z.string() })),
});
const membershipsSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string(), version: z.number(), state: z.string() })),
});

type PlanRecord = z.infer<typeof planRecordSchema>;
type Draft = { name: string; memberId?: string; planId?: string };

/** This month's money, taken from the plan's own record. */
export type MonthlyPayment = Readonly<{
  /** In the currency's minor unit, as staff type it. */
  amount: number;
  /** The same amount as the app writes money: "€47.00". */
  shownAmount: string;
  /** Today at the location, `YYYY-MM-DD`. */
  paidOn: string;
}>;

export type ManualMember = Readonly<{
  memberName: string;
  /** Adds the member and opens their membership on a new monthly plan. */
  joinMonthlyPlan: () => Promise<Readonly<{ memberId: string; memberName: string; payment: MonthlyPayment }>>;
}>;

export function createManualMember(location: BillingOffLocation): ManualMember {
  const draft: Draft = { name: `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}` };
  location.afterRestore(() => removeMember(location, draft));
  return {
    memberName: draft.name,
    joinMonthlyPlan: () => joinMonthlyPlan(location, draft),
  };
}

async function joinMonthlyPlan(
  location: BillingOffLocation,
  draft: Draft,
): ReturnType<ManualMember['joinMonthlyPlan']> {
  const { locationId, currency } = location;
  const member = await post(location, MEMBER_PATH, {
    name: draft.name,
    email: `${draft.name.replace(' ', '-').toLowerCase()}@example.test`,
    homeLocationId: locationId,
  });
  const memberId = expectSchema(idSchema, member).id;
  draft.memberId = memberId;
  const plan = await post(location, PLAN_PATH, {
    name: draft.name,
    kind: PLAN_RECURRING,
    locationIds: [locationId],
    prices: [{ locationId, amount: MONTHLY_PRICE, currency }],
    period: PERIOD_MONTH,
    trialDays: 0,
    anyOpenHours: true,
    active: true,
  });
  const planId = expectSchema(idSchema, plan).id;
  draft.planId = planId;
  const record = await readPlan(location, planId);
  const price = record.prices.find(item => item.locationId === locationId);
  if (!price) throw new Error('the plan record has no price at the new location');
  await post(location, MEMBERSHIP_PATH, { memberId, planId, soldAtLocationId: locationId });
  return {
    memberId,
    memberName: draft.name,
    payment: {
      amount: price.amount,
      shownAmount: new Intl.NumberFormat('en-IE', { style: 'currency', currency: price.currency }).format(
        price.amount / MINOR_UNITS,
      ),
      paidOn: dublinToday(),
    },
  };
}

async function post({ api }: BillingOffLocation, path: string, data: object): Promise<unknown> {
  const response = await api.staff.post(path, { headers: api.staffHeaders, data });
  return requireJson(response, `POST ${path}`);
}

async function readPlan({ api }: BillingOffLocation, planId: string): Promise<PlanRecord> {
  const path = `${PLAN_PATH}/${planId}`;
  const response = await api.staff.get(path, { headers: api.staffHeaders });
  return expectSchema(planRecordSchema, await requireJson(response, `GET ${path}`));
}

/** Each step runs even if an earlier one failed. */
async function removeMember(location: BillingOffLocation, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  for (const step of [cancelMemberships, eraseMember, deactivatePlan]) {
    try {
      await step(location, draft);
    } catch (error) {
      problems.push(error);
    }
  }
  if (problems.length > 0) {
    throw new AggregateError(problems, `manual-member teardown failed\n${problems.map(String).join('\n')}`);
  }
}

async function cancelMemberships(location: BillingOffLocation, { memberId }: Draft): Promise<void> {
  if (!memberId) return;
  const { api } = location;
  const listed = await api.staff.get(MEMBERSHIP_PATH, { headers: api.staffHeaders, params: { memberId } });
  const { data } = expectSchema(membershipsSchema, await requireJson(listed, `GET ${MEMBERSHIP_PATH}`));
  for (const membership of data.filter(item => item.state !== MEMBERSHIP_CANCELLED)) {
    await post(location, `${MEMBERSHIP_PATH}/${membership.id}/cancel`, { version: membership.version });
  }
}

async function eraseMember({ api }: BillingOffLocation, { memberId }: Draft): Promise<void> {
  if (!memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}

async function deactivatePlan(location: BillingOffLocation, { planId }: Draft): Promise<void> {
  if (!planId) return;
  const { api } = location;
  const { id, ...plan } = await readPlan(location, planId);
  const path = `${PLAN_PATH}/${id}`;
  const response = await api.staff.put(path, { headers: api.staffHeaders, data: { ...plan, active: false } });
  await requireJson(response, `PUT ${path}`);
}
