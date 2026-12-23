import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { requireJson, type StaffApi } from './class-sessions';
import { athleteIdFor } from './met-stripe';
import { SEEDED_GYM_LOCATION } from './seeded';

// A member, linked to a local account, on a free plan that is open only in the given hours at BJJ Éire. The front-desk
// tablet judges those hours on the location's clock.

const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const MEMBER_PATH = '/api/v1/member/admin';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const LOCATION_TIME_ZONE = 'Europe/Dublin';
const PLAN_FREE = 'free';
const PLAN_CLASS_PACK = 'classPack';
const CURRENCY_EUR = 'EUR';
/** `MemberApp` mounts `/m`, where the member's code is shown. */
const DESK_FLAGS = ['Gym', 'Attendance', 'FacilityAccess', 'MemberApp'] as const;
const TOKEN_LENGTH = 12;
/** Wider than a test run, and than the hour the clocks repeat in autumn. */
const HOURS_EITHER_SIDE = 2;
const MS_PER_HOUR = 3_600_000;
const START_OF_DAY = '00:00';
/** A window ends before its `to`, and no time reads `24:00`, so this leaves no gap before midnight. */
const END_OF_DAY = '23:59:59.999';
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const idSchema = z.object({ id: z.string().min(1) });
const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

/** Hours a plan covers at one location. `weekday` is ISO, Monday first. */
export type AccessWindow = Readonly<{ locationId: string; weekday: number; from: string; to: string }>;

/** The hours a plan allows, worked out from the moment the member joins it. */
export type PlanHours = (locationId: string, now: Date) => AccessWindow[];

type PlanCommand = {
  name: string;
  kind: string;
  locationIds: string[];
  prices: { locationId: string; amount: number; currency: string }[];
  trialDays: number;
  anyOpenHours: boolean;
  accessWindows: AccessWindow[];
  active: boolean;
  classCount?: number;
};

type Draft = {
  token: string;
  memberName: string;
  memberEmail: string;
  staffHeaders?: Readonly<Record<string, string>>;
  memberId?: string;
  planId?: string;
  planVersion?: number;
  plan?: PlanCommand;
};

export type DeskMember = Readonly<{
  memberId: string;
  memberName: string;
  /** Unique to this member. Names what else the test creates. */
  token: string;
  /** Creates the plan with its hours and opens this member's membership on it. */
  joinPlan: () => Promise<void>;
}>;

export type DeskMemberHandle = Readonly<{
  deskMember: DeskMember;
  remove: () => Promise<void>;
}>;

export type DeskMemberOptions = Readonly<{
  /** Links the member to the local account with this email, so the member can show their own code. */
  memberEmail: string;
  /** Defaults to hours that cover the moment the member joins. */
  hours?: PlanHours;
  /** Set false when no entry has to be logged, so Facility access is not required. Defaults to true. */
  needsFacilityAccess?: boolean;
  /** Makes the plan a class pack of this many classes. At 0 it covers no class. */
  classesInPlan?: number;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** A new member at BJJ Éire. Not a seeded member. Removed, with the plan, by `remove`. */
export async function createDeskMember(
  playwright: PlaywrightApi,
  options: DeskMemberOptions,
): Promise<DeskMemberHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft = blankDraft(options.memberEmail);
  const hours = options.hours ?? hoursAround;
  try {
    await provision(staff, draft, options.needsFacilityAccess ?? true);
    const { memberId } = draft;
    if (!memberId) throw new Error('member was not created');
    return {
      deskMember: {
        memberId,
        memberName: draft.memberName,
        token: draft.token,
        joinPlan: () => joinPlan(staff, draft, { hours, classesInPlan: options.classesInPlan }),
      },
      remove: () => closeOut(staff, draft),
    };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'desk-member setup failed');
    }
    throw error;
  }
}

/** Two hours either side of `now` on the location's clock, split in two when that crosses midnight. */
export function hoursAround(locationId: string, now: Date): AccessWindow[] {
  const from = locationClock(new Date(now.getTime() - HOURS_EITHER_SIDE * MS_PER_HOUR));
  const to = locationClock(new Date(now.getTime() + HOURS_EITHER_SIDE * MS_PER_HOUR));
  if (from.weekday === to.weekday) return [{ locationId, weekday: from.weekday, from: from.time, to: to.time }];
  return [
    { locationId, weekday: from.weekday, from: from.time, to: END_OF_DAY },
    { locationId, weekday: to.weekday, from: START_OF_DAY, to: to.time },
  ];
}

/** The same window moved `offset` hours from the moment of joining. At 12 it stays shut for the whole test. */
export function hoursCentredAhead(offset: number): PlanHours {
  return (locationId, now) => hoursAround(locationId, new Date(now.getTime() + offset * MS_PER_HOUR));
}

function locationClock(at: Date): { weekday: number; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: LOCATION_TIME_ZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find(item => item.type === type)?.value ?? '';
  const weekday = WEEKDAYS.indexOf(part('weekday')) + 1;
  if (weekday === 0) throw new Error(`no weekday for ${at.toISOString()}`);
  return { weekday, time: `${part('hour')}:${part('minute')}` };
}

function blankDraft(memberEmail: string): Draft {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  return { token, memberName: `PW ${token}`, memberEmail };
}

async function provision(staff: APIRequestContext, draft: Draft, needsFacilityAccess: boolean): Promise<void> {
  await requireDeskOn(staff, needsFacilityAccess);
  const organiser = await signInLocalOrganiser(staff);
  draft.staffHeaders = organiser.authHeaders;
  const response = await staff.post(MEMBER_PATH, {
    headers: organiser.authHeaders,
    data: {
      name: draft.memberName,
      email: draft.memberEmail,
      homeLocationId: SEEDED_GYM_LOCATION.id,
      athleteId: athleteIdFor(draft.memberEmail),
    },
  });
  draft.memberId = expectSchema(idSchema, await requireJson(response, `POST ${MEMBER_PATH}`)).id;
}

/** With a switch off the code is not shown or no entry is logged, so fail here, by name, before the member is created. */
async function requireDeskOn(request: APIRequestContext, needsFacilityAccess: boolean): Promise<void> {
  const response = await request.get(FEATURE_LOCATIONS_PATH);
  const locations = expectSchema(featureLocationsSchema, await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`));
  const flags = locations[SEEDED_GYM_LOCATION.id];
  const needed = DESK_FLAGS.filter(flag => needsFacilityAccess || flag !== 'FacilityAccess');
  const off = needed.filter(flag => flags?.[flag] !== true);
  if (off.length > 0) {
    throw new Error(
      `${off.join(', ')} off at ${SEEDED_GYM_LOCATION.name}. ` +
        `GYM_EXTRAS_FLAG=on selected the @gym-extras-on set, which needs ${needed.join(', ')} on.`,
    );
  }
}

async function joinPlan(
  staff: APIRequestContext,
  draft: Draft,
  terms: Readonly<{ hours: PlanHours; classesInPlan: number | undefined }>,
): Promise<void> {
  if (!draft.staffHeaders || !draft.memberId) throw new Error('member was not created');
  const api: StaffApi = { staff, staffHeaders: draft.staffHeaders };
  const plan: PlanCommand = {
    name: draft.memberName,
    kind: PLAN_FREE,
    locationIds: [SEEDED_GYM_LOCATION.id],
    prices: [{ locationId: SEEDED_GYM_LOCATION.id, amount: 0, currency: CURRENCY_EUR }],
    trialDays: 0,
    anyOpenHours: false,
    accessWindows: terms.hours(SEEDED_GYM_LOCATION.id, new Date()),
    active: true,
    ...(terms.classesInPlan === undefined ? {} : { kind: PLAN_CLASS_PACK, classCount: terms.classesInPlan }),
  };
  const created = await api.staff.post(PLAN_PATH, { headers: api.staffHeaders, data: plan });
  const saved = expectSchema(versionedSchema, await requireJson(created, `POST ${PLAN_PATH}`));
  draft.plan = plan;
  draft.planId = saved.id;
  draft.planVersion = saved.version;
  const opened = await api.staff.post(MEMBERSHIP_PATH, {
    headers: api.staffHeaders,
    data: { memberId: draft.memberId, planId: saved.id, soldAtLocationId: SEEDED_GYM_LOCATION.id },
  });
  await requireJson(opened, `POST ${MEMBERSHIP_PATH}`);
}

async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  try {
    await attempt(() => eraseMember(staff, draft), problems);
    await attempt(() => deactivatePlan(staff, draft), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'desk-member teardown failed');
  } finally {
    await staff.dispose();
  }
}

async function eraseMember(staff: APIRequestContext, draft: Draft): Promise<void> {
  if (!draft.staffHeaders || !draft.memberId) return;
  const response = await staff.post(`${MEMBER_PATH}/${draft.memberId}/erase`, { headers: draft.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${draft.memberId} → ${response.status()}\n${await response.text()}`);
}

async function deactivatePlan(staff: APIRequestContext, draft: Draft): Promise<void> {
  if (!draft.staffHeaders || !draft.planId || !draft.plan || draft.planVersion === undefined) return;
  const response = await staff.put(`${PLAN_PATH}/${draft.planId}`, {
    headers: draft.staffHeaders,
    data: { ...draft.plan, active: false, version: draft.planVersion },
  });
  await requireJson(response, `PUT ${PLAN_PATH}/${draft.planId}`);
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}
