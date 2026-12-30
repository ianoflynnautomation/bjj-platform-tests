import { createHash } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import type { MemberProgress } from '@ui/pages/gym/progress.page';
import type { ReadyMember } from '@ui/pages/gym/readiness.page';
import { cancelClassSessions, collectSessions, dublinWeekday, requireJson, type StaffApi } from './class-sessions';
import { dublinToday } from './full-class';
import { SEEDED_GYM_LOCATION } from './seeded';

const SYSTEM_PATH = '/api/v1/belt/admin/system';
const REQUIREMENT_PATH = '/api/v1/belt/admin/requirement';
const RANK_PATH = '/api/v1/belt/admin/rank';
const ROLL_CALL_PATH = '/api/v1/attendance/admin/roll-call';
const CLASS_PATH = '/api/v1/timetable/admin/class';
const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBERSHIP_PATH = '/api/v1/membership/admin';
const MEMBER_PATH = '/api/v1/member/admin';
const STAFF_PATH = '/api/v1/staff/admin/login';

const WHITE_KEY = 'white';
const WHITE_NAME = 'White';
const RANK_COLOUR = '#FFFFFF';
const ROLE_COACH = 'COACH';
const PLAN_FREE = 'free';
const CURRENCY_EUR = 'EUR';
const DISCIPLINE_GI = 'gi';
const BOOKING_OFF = 'off';
/** When the attendance class starts, on the location's clock. */
export const CLASS_STARTS_AT = '10:00';
const ALLOWED = 'allowed';
const ACCOUNT_SUBJECT_PREFIX = 'local-account:';
const LAST_PROMOTION_ON = '2020-01-15';
/** `LAST_PROMOTION_ON` as the app writes a day. */
const LAST_PROMOTION_SHOWN = '15 Jan 2020';

const TOKEN_LENGTH = 12;
const CLASSES_REQUIRED = 2;
const HELD_STRIPES = 0;
const NEXT_STRIPE = 1;
const RANK_STRIPES = 4;
const RANK_ORDER = 1;
const CLASS_MINUTES = 60;
const CLASS_CAPACITY = 20;

const idSchema = z.object({ id: z.string().min(1) });
const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const rollSchema = z.array(
  z.object({
    outcome: z.string(),
    reason: z.string().nullish(),
    attendanceId: z.string().nullish(),
  }),
);

type BeltRank = { key: string; name: string; colour: string; stripes: number; order: number };
type ClassCommand = {
  name: string;
  locationId: string;
  discipline: string;
  weekday: number;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  booking: string;
  active: boolean;
};
type PlanCommand = {
  name: string;
  kind: string;
  locationIds: string[];
  prices: { locationId: string; amount: number; currency: string }[];
  trialDays: number;
  anyOpenHours: boolean;
  active: boolean;
};
type Draft = {
  token: string;
  memberName: string;
  memberEmail: string;
  classesRequired: number;
  attendances: number;
  systemName: string;
  coachEmail: string;
  coachName: string;
  locationId: string;
  staffHeaders?: Readonly<Record<string, string>>;
  memberId?: string;
  coachId?: string;
  systemId?: string;
  systemVersion?: number;
  planId?: string;
  planVersion?: number;
  plan?: PlanCommand;
  classId?: string;
  classVersion?: number;
  classBody?: ClassCommand;
  sessionIds: string[];
};

/** The member, the class requirement and the attendances this scenario records. Removed with `remove`. */
export type MetStripe = Readonly<{
  coachEmail: string;
  /** What a coach promoting this member should lead to, from the records this creates. */
  promotion: MetStripePromotion;
  member: ReadyMember;
  /** The class the attendances are recorded at, on today's weekday. */
  classId: string;
  /** What the member's own progress page shows for the records this creates. */
  progress: MemberProgress;
  setClassRequirement: () => Promise<void>;
  recordAttendancesSincePromotion: () => Promise<void>;
}>;

export type MetStripePromotion = Readonly<{
  memberId: string;
  memberName: string;
  memberEmail: string;
  systemName: string;
  /** The step after the one held, as the app words it. */
  step: string;
  /** The profile's held rank once that step is recorded. */
  rankLine: string;
  /** The profile's line for that step, recorded by this coach on `day` (`YYYY-MM-DD`). */
  historyLine: (day: string) => string;
}>;

export type MetStripeHandle = Readonly<{
  metStripe: MetStripe;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

export type MetStripeOptions = Readonly<{
  /** Classes the next stripe needs. */
  classesRequired?: number;
  /** Attendances recorded since the last promotion. */
  attendances?: number;
  /** Links the member to the local account with this email. A new `pw-` address otherwise. */
  memberEmail?: string;
  /** Where the member, coach, belt system, plan and class are created. BJJ Éire otherwise. */
  locationId?: string;
}>;

/**
 * A member at BJJ Éire (or `locationId`), a coach there, and a belt system used only at that location.
 * The test sets the class requirement and records the attendances. Not a seeded member.
 */
export async function createMetStripe(
  playwright: PlaywrightApi,
  options: MetStripeOptions = {},
): Promise<MetStripeHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft = blankDraft(options);
  try {
    await provision(staff, draft);
    return { metStripe: expose(staff, draft), remove: () => closeOut(staff, draft) };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'readiness setup failed');
    }
    throw error;
  }
}

function blankDraft(options: MetStripeOptions): Draft {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  const classesRequired = options.classesRequired ?? CLASSES_REQUIRED;
  return {
    token,
    memberName: `PW ${token}`,
    memberEmail: options.memberEmail ?? `pw-${token}@example.test`,
    classesRequired,
    attendances: options.attendances ?? classesRequired,
    systemName: `PW stripe ${token}`,
    coachEmail: `pw-coach-${token}@example.test`,
    coachName: `PW coach ${token}`,
    locationId: options.locationId ?? SEEDED_GYM_LOCATION.id,
    sessionIds: [],
  };
}

function expose(staff: APIRequestContext, draft: Draft): MetStripe {
  const classesDone = `${draft.attendances} of ${draft.classesRequired} classes`;
  if (!draft.classId) throw new Error('class was not created');
  return {
    classId: draft.classId,
    coachEmail: draft.coachEmail,
    promotion: promotionOf(draft),
    member: {
      memberName: draft.memberName,
      classesMet: classesDone,
      rankLine: `${draft.systemName}: ${WHITE_NAME}`,
    },
    progress: {
      systemName: draft.systemName,
      rankName: WHITE_NAME,
      since: `since ${LAST_PROMOTION_SHOWN}`,
      historyLine: `${LAST_PROMOTION_SHOWN}: ${WHITE_NAME}, imported`,
      classesDone,
    },
    setClassRequirement: () => setClassRequirement(staffApi(staff, draft), draft),
    recordAttendancesSincePromotion: () => recordAttendances(staffApi(staff, draft), draft),
  };
}

function promotionOf(draft: Draft): MetStripePromotion {
  if (!draft.memberId) throw new Error('member was not created');
  const step = `${WHITE_NAME}, ${NEXT_STRIPE} stripe`;
  return {
    memberId: draft.memberId,
    memberName: draft.memberName,
    memberEmail: draft.memberEmail,
    systemName: draft.systemName,
    step,
    rankLine: `${draft.systemName}: ${step}`,
    historyLine: day => `${shownDay(day)}: ${step}, recorded by ${draft.coachName}`,
  };
}

/** A `YYYY-MM-DD` day as the app writes it, such as "15 Jan 2020". */
function shownDay(day: string): string {
  return new Intl.DateTimeFormat('en-IE', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

async function provision(staff: APIRequestContext, draft: Draft): Promise<void> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const member = await createMember(api, draft);
  draft.memberId = member.id;
  const coach = await createCoach(api, draft);
  draft.coachId = coach.id;
  const system = await createSystem(api, draft);
  draft.systemId = system.id;
  draft.systemVersion = system.version;
  const plan = planCommand(draft);
  draft.plan = plan;
  const createdPlan = await createPlan(api, plan);
  draft.planId = createdPlan.id;
  draft.planVersion = createdPlan.version;
  await openMembership(api, draft, createdPlan.id);
  const body = classCommand(draft, dublinWeekday(dublinToday()));
  draft.classBody = body;
  const createdClass = await createClass(api, body);
  draft.classId = createdClass.id;
  draft.classVersion = createdClass.version;
  draft.sessionIds = await collectSessions(api, createdClass.id, draft.attendances, draft.locationId);
}

async function setClassRequirement(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.systemId) throw new Error('belt system was not created');
  const response = await api.staff.put(REQUIREMENT_PATH, {
    headers: api.staffHeaders,
    data: {
      beltSystemId: draft.systemId,
      toRank: WHITE_KEY,
      toStripes: NEXT_STRIPE,
      minClasses: draft.classesRequired,
    },
  });
  await requireJson(response, `PUT ${REQUIREMENT_PATH}`);
}

async function recordAttendances(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.memberId || !draft.systemId) throw new Error('member rank cannot be imported yet');
  if (draft.sessionIds.length < draft.attendances) throw new Error('the class sessions were not found');
  await importRank(api, draft.memberId, draft.systemId);
  for (const [index, sessionId] of draft.sessionIds.entries()) {
    await rollCall(api, sessionId, draft.memberId, `${draft.token}-${index}`);
  }
}

async function importRank(api: StaffApi, memberId: string, beltSystemId: string): Promise<void> {
  const response = await api.staff.post(RANK_PATH, {
    headers: api.staffHeaders,
    data: { memberId, beltSystemId, rank: WHITE_KEY, stripes: HELD_STRIPES, on: LAST_PROMOTION_ON },
  });
  await requireJson(response, `POST ${RANK_PATH}`);
}

async function rollCall(api: StaffApi, sessionId: string, memberId: string, opId: string): Promise<void> {
  const response = await api.staff.post(ROLL_CALL_PATH, {
    headers: api.staffHeaders,
    data: { sessionId, memberIds: [memberId], opId, at: new Date().toISOString() },
  });
  const results = expectSchema(rollSchema, await requireJson(response, `POST ${ROLL_CALL_PATH}`));
  const result = results[0];
  if (!result || result.outcome !== ALLOWED || !result.attendanceId) {
    throw new Error(`roll call ${sessionId} was ${result?.outcome ?? 'missing'}: ${result?.reason ?? 'no attendance'}`);
  }
}

function whiteRank(): BeltRank {
  return { key: WHITE_KEY, name: WHITE_NAME, colour: RANK_COLOUR, stripes: RANK_STRIPES, order: RANK_ORDER };
}

async function createSystem(api: StaffApi, draft: Draft): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(SYSTEM_PATH, {
    headers: api.staffHeaders,
    data: { name: draft.systemName, ranks: [whiteRank()], locationIds: [draft.locationId] },
  });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${SYSTEM_PATH}`));
}

function planCommand({ memberName: name, locationId }: Draft): PlanCommand {
  return {
    name,
    kind: PLAN_FREE,
    locationIds: [locationId],
    prices: [{ locationId, amount: 0, currency: CURRENCY_EUR }],
    trialDays: 0,
    anyOpenHours: true,
    active: true,
  };
}

async function createPlan(api: StaffApi, body: PlanCommand): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(PLAN_PATH, { headers: api.staffHeaders, data: body });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${PLAN_PATH}`));
}

async function createMember(api: StaffApi, draft: Draft): Promise<{ id: string }> {
  const response = await api.staff.post(MEMBER_PATH, {
    headers: api.staffHeaders,
    data: {
      name: draft.memberName,
      email: draft.memberEmail,
      homeLocationId: draft.locationId,
      athleteId: athleteIdFor(draft.memberEmail),
    },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${MEMBER_PATH}`));
}

export function athleteIdFor(email: string): string {
  const hex = createHash('sha256').update(email.toLowerCase()).digest('hex');
  return `${ACCOUNT_SUBJECT_PREFIX}${hex}`;
}

async function createCoach(api: StaffApi, draft: Draft): Promise<{ id: string }> {
  const response = await api.staff.post(STAFF_PATH, {
    headers: api.staffHeaders,
    data: {
      email: draft.coachEmail,
      displayName: draft.coachName,
      role: ROLE_COACH,
      locationIds: [draft.locationId],
    },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${STAFF_PATH}`));
}

async function openMembership(api: StaffApi, draft: Draft, planId: string): Promise<void> {
  const response = await api.staff.post(MEMBERSHIP_PATH, {
    headers: api.staffHeaders,
    data: { memberId: draft.memberId, planId, soldAtLocationId: draft.locationId },
  });
  await requireJson(response, `POST ${MEMBERSHIP_PATH}`);
}

function classCommand({ memberName: name, locationId }: Draft, weekday: number): ClassCommand {
  return {
    name,
    locationId,
    discipline: DISCIPLINE_GI,
    weekday,
    startsAt: CLASS_STARTS_AT,
    durationMinutes: CLASS_MINUTES,
    capacity: CLASS_CAPACITY,
    booking: BOOKING_OFF,
    active: true,
  };
}

async function createClass(api: StaffApi, body: ClassCommand): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(CLASS_PATH, { headers: api.staffHeaders, data: body });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${CLASS_PATH}`));
}

function staffApi(staff: APIRequestContext, draft: Draft): StaffApi | undefined {
  if (!draft.staffHeaders) return undefined;
  return { staff, staffHeaders: draft.staffHeaders };
}

async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  try {
    const api = staffApi(staff, draft);
    await attempt(() => retireClass(api, draft), problems);
    await attempt(() => deactivatePlan(api, draft), problems);
    await attempt(() => eraseMember(api, draft.memberId), problems);
    await attempt(() => removeCoach(api, draft.coachId), problems);
    await attempt(() => detachSystem(api, draft), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'readiness teardown failed');
  } finally {
    await staff.dispose();
  }
}

async function retireClass(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.classId || !draft.classBody || draft.classVersion === undefined) return;
  const response = await api.staff.put(`${CLASS_PATH}/${draft.classId}`, {
    headers: api.staffHeaders,
    data: { ...draft.classBody, active: false, version: draft.classVersion },
  });
  await requireJson(response, `PUT ${CLASS_PATH}/${draft.classId}`);
  await cancelClassSessions(api, draft.classId, draft.locationId);
}

async function deactivatePlan(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.planId || !draft.plan || draft.planVersion === undefined) return;
  const response = await api.staff.put(`${PLAN_PATH}/${draft.planId}`, {
    headers: api.staffHeaders,
    data: { ...draft.plan, active: false, version: draft.planVersion },
  });
  await requireJson(response, `PUT ${PLAN_PATH}/${draft.planId}`);
}

async function eraseMember(api: StaffApi | undefined, memberId: string | undefined): Promise<void> {
  if (!api || !memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}

async function removeCoach(api: StaffApi | undefined, coachId: string | undefined): Promise<void> {
  if (!api || !coachId) return;
  const response = await api.staff.delete(`${STAFF_PATH}/${coachId}`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`DELETE ${STAFF_PATH}/${coachId} → ${response.status()}\n${await response.text()}`);
}

/** The belt API cannot delete a system. Dropping every location takes it off the readiness list. */
async function detachSystem(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.systemId || draft.systemVersion === undefined) return;
  const response = await api.staff.put(`${SYSTEM_PATH}/${draft.systemId}`, {
    headers: api.staffHeaders,
    data: { name: draft.systemName, ranks: [whiteRank()], locationIds: [], version: draft.systemVersion },
  });
  await requireJson(response, `PUT ${SYSTEM_PATH}/${draft.systemId}`);
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}
