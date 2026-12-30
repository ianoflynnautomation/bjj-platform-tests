import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { cancelClassSessions, requireJson, type StaffApi } from './class-sessions';
import { dublinTomorrowWeekday } from './full-class';
import { athleteIdFor } from './met-stripe';

// A class pack and a class at a new location, so the cancellation rule the test sets touches no seeded location.
// The window is the longest the API takes, so a cancel of tomorrow's class is always a late one.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const RULES_PATH = '/api/v1/booking/admin/rules';
const CLASS_PATH = '/api/v1/timetable/admin/class';
const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const MEMBER_PATH = '/api/v1/member/admin';
const MY_MEMBERSHIP_PATH = '/api/v1/me/membership';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const COUNTRY_IE = 'IE';
const NEEDED_FLAGS = ['Gym', 'Booking'] as const;
const PLAN_CLASS_PACK = 'classPack';
const CLASSES_IN_PACK = 3;
const LATE_RULE_USE_CREDIT = 'useCredit';
const CANCEL_WINDOW_HOURS = 168;
const WAITLIST_CUT_OFF_HOURS = 2;
const TRIAL_LIMIT = 1;
const DISCIPLINE_GI = 'gi';
const BOOKING_REQUIRED = 'required';
const CLASS_STARTS_AT = '10:00';
const CLASS_MINUTES = 60;
const CLASS_CAPACITY = 5;
const TOKEN_LENGTH = 12;
/** A new location stays off the flag list until the 30s cache expires. */
const FLAG_WAIT_MS = 41_000;
const FLAG_POLL_MS = 1_000;

export const LOCATION_ADDRESS = {
  street: '1 Quay Street',
  postcode: 'D01 AB12',
  city: 'Dublin',
  country: COUNTRY_IE,
} as const;

const idSchema = z.object({ id: z.string().min(1) });
const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const rulesSchema = z.object({ cancelWindowHours: z.number(), lateRule: z.string(), version: z.number() });
const myMembershipsSchema = z.array(z.object({ id: z.string(), classesLeft: z.number().nullish() }));
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

type Versioned = { id: string; version: number };
type ClassCommand = Readonly<Record<string, string | number | boolean>>;
type PlanCommand = Readonly<{
  name: string;
  kind: string;
  locationIds: string[];
  prices: { locationId: string; amount: number; currency: string }[];
  trialDays: number;
  anyOpenHours: boolean;
  active: boolean;
  classCount: number;
}>;
type Draft = {
  name: string;
  staffHeaders?: Readonly<Record<string, string>>;
  location?: Versioned;
  memberId?: string;
  plan?: PlanCommand & Versioned;
  membershipId?: string;
  timetableClass?: Versioned & { body: ClassCommand };
};

/** The member's class pack and the class they book, at a location only this test uses. */
export type LateCancel = Readonly<{
  className: string;
  classesInPack: number;
  cancelWindowHours: number;
  /** The owner sets the location's rule: a late cancel keeps the class used. Throws unless it is stored. */
  countLateCancelAsUsed: () => Promise<void>;
  /** The classes left on the pack, as the member's own membership record says. */
  readClassesLeft: (accountHeaders: Readonly<Record<string, string>>) => Promise<number>;
}>;

export type LateCancelHandle = Readonly<{
  lateCancel: LateCancel;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/**
 * A new location with a class tomorrow, and a member linked to `memberEmail` holding a class pack there.
 * Not a seeded record. Removed with `remove`, including on setup failure.
 */
export async function createLateCancel(playwright: PlaywrightApi, memberEmail: string): Promise<LateCancelHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft: Draft = {
    name: `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}`,
  };
  try {
    await provision(staff, draft, memberEmail);
    return { lateCancel: expose(staff, draft), remove: () => closeOut(staff, draft) };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'late-cancel setup failed');
    }
    throw error;
  }
}

function expose(staff: APIRequestContext, draft: Draft): LateCancel {
  return {
    className: draft.name,
    classesInPack: CLASSES_IN_PACK,
    cancelWindowHours: CANCEL_WINDOW_HOURS,
    countLateCancelAsUsed: () => saveRule(staff, draft),
    readClassesLeft: accountHeaders => readClassesLeft(staff, draft, accountHeaders),
  };
}

async function provision(staff: APIRequestContext, draft: Draft, memberEmail: string): Promise<void> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const location = await post(api, LOCATION_PATH, {
    name: draft.name,
    address: LOCATION_ADDRESS,
    timeZone: DUBLIN,
    currency: CURRENCY_EUR,
  });
  draft.location = expectSchema(versionedSchema, location);
  const locationId = draft.location.id;
  await waitUntilBookingOn(staff, locationId);
  const member = await post(api, MEMBER_PATH, {
    name: draft.name,
    email: memberEmail,
    homeLocationId: locationId,
    athleteId: athleteIdFor(memberEmail),
  });
  draft.memberId = expectSchema(idSchema, member).id;
  await openPack(api, draft, locationId);
  await createClass(api, draft, locationId);
}

export async function waitUntilBookingOn(request: APIRequestContext, locationId: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const response = await request.get(FEATURE_LOCATIONS_PATH, { timeout: TIMEOUTS.action });
        const locations = expectSchema(
          featureLocationsSchema,
          await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`),
        );
        return NEEDED_FLAGS.every(flag => locations[locationId]?.[flag] === true);
      },
      {
        message: `${NEEDED_FLAGS.join(' and ')} not on at the new location`,
        intervals: [FLAG_POLL_MS],
        timeout: FLAG_WAIT_MS,
      },
    )
    .toBe(true);
}

async function openPack(api: StaffApi, draft: Draft, locationId: string): Promise<void> {
  const plan: PlanCommand = {
    name: draft.name,
    kind: PLAN_CLASS_PACK,
    locationIds: [locationId],
    prices: [{ locationId, amount: 0, currency: CURRENCY_EUR }],
    trialDays: 0,
    anyOpenHours: true,
    active: true,
    classCount: CLASSES_IN_PACK,
  };
  draft.plan = { ...plan, ...expectSchema(versionedSchema, await post(api, PLAN_PATH, plan)) };
  const membership = await post(api, MEMBERSHIP_PATH, {
    memberId: draft.memberId,
    planId: draft.plan.id,
    soldAtLocationId: locationId,
  });
  draft.membershipId = expectSchema(idSchema, membership).id;
}

async function createClass(api: StaffApi, draft: Draft, locationId: string): Promise<void> {
  const body: ClassCommand = {
    name: draft.name,
    locationId,
    discipline: DISCIPLINE_GI,
    weekday: dublinTomorrowWeekday(),
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: CLASS_CAPACITY,
    booking: BOOKING_REQUIRED,
    active: true,
  };
  draft.timetableClass = { ...expectSchema(versionedSchema, await post(api, CLASS_PATH, body)), body };
}

async function saveRule(staff: APIRequestContext, draft: Draft): Promise<void> {
  if (!draft.staffHeaders || !draft.location) throw new Error('the location was not created');
  const path = `${RULES_PATH}/${draft.location.id}`;
  const current = await staff.get(path, { headers: draft.staffHeaders });
  const { version } = expectSchema(rulesSchema, await requireJson(current, `GET ${path}`));
  const response = await staff.put(path, {
    headers: draft.staffHeaders,
    data: {
      cancelWindowHours: CANCEL_WINDOW_HOURS,
      lateRule: LATE_RULE_USE_CREDIT,
      lateFee: 0,
      waitlistCutOffHours: WAITLIST_CUT_OFF_HOURS,
      trialLimit: TRIAL_LIMIT,
      version,
    },
  });
  const saved = expectSchema(rulesSchema, await requireJson(response, `PUT ${path}`));
  if (saved.lateRule !== LATE_RULE_USE_CREDIT || saved.cancelWindowHours !== CANCEL_WINDOW_HOURS) {
    throw new Error(`cancellation rule at ${draft.location.id} was not stored as set`);
  }
}

async function readClassesLeft(
  request: APIRequestContext,
  draft: Draft,
  accountHeaders: Readonly<Record<string, string>>,
): Promise<number> {
  const response = await request.get(MY_MEMBERSHIP_PATH, { headers: { ...accountHeaders } });
  const rows = expectSchema(myMembershipsSchema, await requireJson(response, `GET ${MY_MEMBERSHIP_PATH}`));
  const left = rows.find(row => row.id === draft.membershipId)?.classesLeft;
  if (left === undefined || left === null) throw new Error('the member has no class pack in their memberships');
  return left;
}

async function post(api: StaffApi, path: string, data: object): Promise<unknown> {
  const response = await api.staff.post(path, { headers: api.staffHeaders, data });
  return requireJson(response, `POST ${path}`);
}

/** Cancelling the sessions also cancels any booking the test left open. */
async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  try {
    if (!draft.staffHeaders) return;
    const api: StaffApi = { staff, staffHeaders: draft.staffHeaders };
    await attempt(() => retireClass(api, draft), problems);
    await attempt(() => eraseMember(api, draft.memberId), problems);
    await attempt(() => deactivatePlan(api, draft), problems);
    await attempt(() => closeLocation(api, draft.location), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'late-cancel teardown failed');
  } finally {
    await staff.dispose();
  }
}

async function retireClass(api: StaffApi, draft: Draft): Promise<void> {
  const { timetableClass, location } = draft;
  if (!timetableClass || !location) return;
  const path = `${CLASS_PATH}/${timetableClass.id}`;
  const response = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: { ...timetableClass.body, active: false, version: timetableClass.version },
  });
  await requireJson(response, `PUT ${path}`);
  await cancelClassSessions(api, timetableClass.id, location.id);
}

async function eraseMember(api: StaffApi, memberId: string | undefined): Promise<void> {
  if (!memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}

async function deactivatePlan(api: StaffApi, draft: Draft): Promise<void> {
  if (!draft.plan) return;
  const { id, ...plan } = draft.plan;
  const response = await api.staff.put(`${PLAN_PATH}/${id}`, {
    headers: api.staffHeaders,
    data: { ...plan, active: false },
  });
  await requireJson(response, `PUT ${PLAN_PATH}/${id}`);
}

export async function closeLocation(api: StaffApi, location: Versioned | undefined): Promise<void> {
  if (!location) return;
  const response = await api.staff.post(`${LOCATION_PATH}/${location.id}/close`, {
    headers: api.staffHeaders,
    data: { version: location.version },
  });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST close ${location.id} → ${response.status()}\n${await response.text()}`);
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}
