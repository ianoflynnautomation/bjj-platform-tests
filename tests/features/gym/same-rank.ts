import { createHash } from 'node:crypto';
import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type APIResponse, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const SYSTEM_PATH = '/api/v1/belt/admin/system';
const PROMOTION_PATH = '/api/v1/belt/admin/promotion';
const MEMBER_PATH = '/api/v1/member/admin';
const STAFF_PATH = '/api/v1/staff/admin/login';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const COUNTRY_IE = 'IE';
const ROLE_COACH = 'COACH';
const WHITE_KEY = 'white';
const WHITE_NAME = 'White';
const RANK_COLOUR = '#FFFFFF';
const ACCOUNT_SUBJECT_PREFIX = 'local-account:';
const GYM_FLAG = 'Gym';
const BELT_FLAG = 'BeltTracking';
const NEEDED_FLAGS = [GYM_FLAG, BELT_FLAG] as const;

const TOKEN_LENGTH = 12;
const FLAG_CACHE_MS = 30_000;
const FLAG_WAIT_MS = 41_000;
const FLAG_POLL_MS = 1_000;
const AWARDED_STRIPES = 1;
const RANK_STRIPES = 4;
const RANK_ORDER = 1;

const LOCATION_ADDRESS = {
  street: '1 Quay Street',
  postcode: 'D01 AB12',
  city: 'Dublin',
  country: COUNTRY_IE,
} as const;

const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const idSchema = z.object({ id: z.string().min(1) });
const promotionSchema = z.object({
  locationId: z.string(),
  toRank: z.string(),
  toStripes: z.number(),
  toRankName: z.string(),
});
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

type StaffApi = { staff: APIRequestContext; staffHeaders: Readonly<Record<string, string>> };
type BeltRank = { key: string; name: string; colour: string; stripes: number; order: number };
type Draft = {
  memberName: string;
  systemName: string;
  rankLine: string;
  coachEmail: string;
  coachName: string;
  staffHeaders?: Readonly<Record<string, string>>;
  firstLocationId?: string;
  firstLocationVersion?: number;
  secondLocationId?: string;
  secondLocationVersion?: number;
  systemId?: string;
  systemVersion?: number;
  memberId?: string;
  coachId?: string;
};

/** The member, the coach at the second location, and the rank recorded at the first. */
export type SameRank = Readonly<{
  coachEmail: string;
  memberId: string;
  memberName: string;
  /** What the profile shows for the promotion recorded at the first location. */
  rankLine: string;
  promoteAtFirstLocation: () => Promise<void>;
}>;

export type SameRankHandle = Readonly<{
  sameRank: SameRank;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/**
 * Two new locations and one member. The member's home is the second location, because a coach
 * can open a member only at a location they work at. The promotion is recorded at the first.
 * Not a seeded member. Removed with `remove`.
 */
export async function createSameRank(playwright: PlaywrightApi): Promise<SameRankHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft = blankDraft();
  try {
    await provision(staff, draft);
    const memberId = draft.memberId;
    if (!memberId) throw new Error('member was not created');
    return { sameRank: expose(staff, draft, memberId), remove: () => closeOut(staff, draft) };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'same-rank setup failed');
    }
    throw error;
  }
}

function blankDraft(): Draft {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  const systemName = `PW rank ${token}`;
  return {
    memberName: `PW ${token}`,
    systemName,
    rankLine: `${systemName}: ${WHITE_NAME}, ${AWARDED_STRIPES} stripe`,
    coachEmail: `pw-coach-${token}@example.test`,
    coachName: `PW coach ${token}`,
  };
}

function expose(staff: APIRequestContext, draft: Draft, memberId: string): SameRank {
  return {
    coachEmail: draft.coachEmail,
    memberId,
    memberName: draft.memberName,
    rankLine: draft.rankLine,
    promoteAtFirstLocation: () => promoteAtFirst(staffApi(staff, draft), draft),
  };
}

async function provision(staff: APIRequestContext, draft: Draft): Promise<void> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const first = await createLocation(api, `${draft.memberName} a`);
  draft.firstLocationId = first.id;
  draft.firstLocationVersion = first.version;
  const second = await createLocation(api, `${draft.memberName} b`);
  draft.secondLocationId = second.id;
  draft.secondLocationVersion = second.version;
  await waitUntilBeltsOn(api, first.id, second.id);
  const system = await createSystem(api, draft);
  draft.systemId = system.id;
  draft.systemVersion = system.version;
  const member = await createMember(api, draft, second.id);
  draft.memberId = member.id;
  const coach = await createCoach(api, draft, second.id);
  draft.coachId = coach.id;
}

async function promoteAtFirst(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.memberId || !draft.systemId || !draft.firstLocationId) {
    throw new Error('the promotion cannot be recorded yet');
  }
  const response = await api.staff.post(PROMOTION_PATH, {
    headers: api.staffHeaders,
    data: {
      memberId: draft.memberId,
      beltSystemId: draft.systemId,
      toRank: WHITE_KEY,
      toStripes: AWARDED_STRIPES,
      locationId: draft.firstLocationId,
    },
  });
  const recorded = expectSchema(promotionSchema, await requireJson(response, `POST ${PROMOTION_PATH}`));
  if (recorded.locationId !== draft.firstLocationId || recorded.toStripes !== AWARDED_STRIPES) {
    throw new Error('promotion was not recorded at the first location');
  }
}

function whiteRank(): BeltRank {
  return { key: WHITE_KEY, name: WHITE_NAME, colour: RANK_COLOUR, stripes: RANK_STRIPES, order: RANK_ORDER };
}

async function createLocation(api: StaffApi, name: string): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name, address: LOCATION_ADDRESS, timeZone: DUBLIN, currency: CURRENCY_EUR },
  });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${LOCATION_PATH}`));
}

async function waitUntilBeltsOn(api: StaffApi, firstId: string, secondId: string): Promise<void> {
  // A new location stays off this list until the 30s flag cache expires, so the second look waits that long.
  await expect
    .poll(() => locationsHaveBelts(api, firstId, secondId), {
      message: 'Belt tracking is not on at the new locations',
      intervals: [FLAG_CACHE_MS, FLAG_POLL_MS],
      timeout: FLAG_WAIT_MS,
    })
    .toBe(true);
}

async function locationsHaveBelts(api: StaffApi, firstId: string, secondId: string): Promise<boolean> {
  return beltsAreOn(await featureLocations(api), firstId, secondId);
}

async function featureLocations(api: StaffApi): Promise<Record<string, Record<string, boolean>>> {
  const response = await api.staff.get(FEATURE_LOCATIONS_PATH, {
    headers: api.staffHeaders,
    timeout: TIMEOUTS.action,
  });
  return expectSchema(featureLocationsSchema, await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`));
}

function beltsAreOn(locations: Record<string, Record<string, boolean>>, firstId: string, secondId: string): boolean {
  return [firstId, secondId].every(locationId => {
    const flags = locations[locationId];
    return NEEDED_FLAGS.every(flag => flags?.[flag] === true);
  });
}

async function createSystem(api: StaffApi, draft: Draft): Promise<{ id: string; version: number }> {
  if (!draft.firstLocationId || !draft.secondLocationId) throw new Error('locations were not created');
  const response = await api.staff.post(SYSTEM_PATH, {
    headers: api.staffHeaders,
    data: {
      name: draft.systemName,
      ranks: [whiteRank()],
      locationIds: [draft.firstLocationId, draft.secondLocationId],
    },
  });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${SYSTEM_PATH}`));
}

async function createMember(api: StaffApi, draft: Draft, homeLocationId: string): Promise<{ id: string }> {
  const response = await api.staff.post(MEMBER_PATH, {
    headers: api.staffHeaders,
    data: {
      name: draft.memberName,
      email: memberEmail(draft.coachEmail),
      homeLocationId,
      athleteId: athleteIdFor(memberEmail(draft.coachEmail)),
    },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${MEMBER_PATH}`));
}

function memberEmail(coachEmail: string): string {
  return coachEmail.replace('pw-coach-', 'pw-');
}

function athleteIdFor(email: string): string {
  const hex = createHash('sha256').update(email.toLowerCase()).digest('hex');
  return `${ACCOUNT_SUBJECT_PREFIX}${hex}`;
}

export async function createCoach(
  api: StaffApi,
  draft: Readonly<{ coachEmail: string; coachName: string }>,
  locationId: string,
): Promise<{ id: string }> {
  const response = await api.staff.post(STAFF_PATH, {
    headers: api.staffHeaders,
    data: {
      email: draft.coachEmail,
      displayName: draft.coachName,
      role: ROLE_COACH,
      locationIds: [locationId],
    },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${STAFF_PATH}`));
}

function staffApi(staff: APIRequestContext, draft: Draft): StaffApi | undefined {
  if (!draft.staffHeaders) return undefined;
  return { staff, staffHeaders: draft.staffHeaders };
}

async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  try {
    const api = staffApi(staff, draft);
    await attempt(() => eraseMember(api, draft.memberId), problems);
    await attempt(() => removeCoach(api, draft.coachId), problems);
    await attempt(() => detachSystem(api, draft), problems);
    await attempt(() => closeLocation(api, draft.firstLocationId, draft.firstLocationVersion), problems);
    await attempt(() => closeLocation(api, draft.secondLocationId, draft.secondLocationVersion), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'same-rank teardown failed');
  } finally {
    await staff.dispose();
  }
}

async function eraseMember(api: StaffApi | undefined, memberId: string | undefined): Promise<void> {
  if (!api || !memberId) return;
  const response = await api.staff.post(`${MEMBER_PATH}/${memberId}/erase`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST erase ${memberId} → ${response.status()}\n${await response.text()}`);
}

export async function removeCoach(api: StaffApi | undefined, coachId: string | undefined): Promise<void> {
  if (!api || !coachId) return;
  const response = await api.staff.delete(`${STAFF_PATH}/${coachId}`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`DELETE ${STAFF_PATH}/${coachId} → ${response.status()}\n${await response.text()}`);
}

/** The belt API cannot delete a system. Dropping every location takes it off both locations. */
async function detachSystem(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.systemId || draft.systemVersion === undefined) return;
  const response = await api.staff.put(`${SYSTEM_PATH}/${draft.systemId}`, {
    headers: api.staffHeaders,
    data: { name: draft.systemName, ranks: [whiteRank()], locationIds: [], version: draft.systemVersion },
  });
  await requireJson(response, `PUT ${SYSTEM_PATH}/${draft.systemId}`);
}

async function closeLocation(
  api: StaffApi | undefined,
  locationId: string | undefined,
  version: number | undefined,
): Promise<void> {
  if (!api || !locationId || version === undefined) return;
  const response = await api.staff.post(`${LOCATION_PATH}/${locationId}/close`, {
    headers: api.staffHeaders,
    data: { version },
  });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST close ${locationId} → ${response.status()}\n${await response.text()}`);
}

async function requireJson(response: APIResponse, label: string): Promise<unknown> {
  if (!response.ok()) throw new Error(`${label} → ${response.status()}\n${await response.text()}`);
  return response.json() as unknown;
}

async function attempt(action: () => Promise<void>, problems: unknown[]): Promise<void> {
  try {
    await action();
  } catch (error) {
    problems.push(error);
  }
}
