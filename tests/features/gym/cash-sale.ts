import { createHash } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { APIRequestContext, APIResponse, PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { type DropInSale, type TillQuote } from '@ui/pages/gym/till.page';

// A drop-in is taxed at the membership rate. The sale rate is different on purpose: a till that taxed
// it as merch would show another total. Prices exclude tax, so the tax is on top. Half up to the cent.

const LOCATION_PATH = '/api/v1/organisation/admin/location';
const SETTINGS_PATH = '/api/v1/billing/admin/settings';
const PLAN_PATH = '/api/v1/membership-plan/admin';
const MEMBER_PATH = '/api/v1/member/admin';
const STAFF_PATH = '/api/v1/staff/admin/login';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const COUNTRY_IE = 'IE';
const DROP_IN = 'dropIn';
const FRONT_DESK = 'FRONT_DESK';
const ACCOUNT_SUBJECT_PREFIX = 'local-account:';
const CARD = 'card';
const GYM_FLAG = 'Gym';
const BILLING_FLAG = 'Billing';
const POS_FLAG = 'PointOfSale';
const DESK_FLAGS = [GYM_FLAG, BILLING_FLAG, POS_FLAG] as const;

const TOKEN_LENGTH = 12;
const FLAG_WAIT_MS = 35_000;
const FLAG_POLL_MS = 1000;
const TAX_BASIS = 10_000;
const DROP_IN_PRICE = 1555;
const MEMBERSHIP_RATE = 900;
const SALE_RATE = 2300;
const PRICES_INCLUDE_TAX = false;
const RETRY_AFTER_ONE_DAY = 1;
const RETRY_AFTER_THREE_DAYS = 3;
const RETRY_AFTER_FIVE_DAYS = 5;
const RETRY_AFTER_SEVEN_DAYS = 7;
const RETRY_DAYS = [RETRY_AFTER_ONE_DAY, RETRY_AFTER_THREE_DAYS, RETRY_AFTER_FIVE_DAYS, RETRY_AFTER_SEVEN_DAYS];
const MULTIPLY = '\u00d7';
const DOT = '\u00b7';

const LOCATION_ADDRESS = {
  street: '1 Quay Street',
  postcode: 'D01 AB12',
  city: 'Dublin',
  country: COUNTRY_IE,
} as const;

const idSchema = z.object({ id: z.string().min(1) });
const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const settingsSchema = z.object({
  pricesIncludeTax: z.boolean(),
  taxRates: z.object({ membership: z.number(), sale: z.number() }),
});
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

type PlanPrice = { locationId: string; amount: number; currency: string };
type PlanCommand = {
  name: string;
  kind: string;
  locationIds: string[];
  prices: PlanPrice[];
  trialDays: number;
  anyOpenHours: boolean;
  active: boolean;
};
type StaffApi = { staff: APIRequestContext; staffHeaders: Readonly<Record<string, string>> };
type Draft = {
  memberName: string;
  itemLabel: string;
  quote: TillQuote;
  frontDeskEmail: string;
  frontDeskName: string;
  receiptAddress: string;
  paidAmount: string;
  staffHeaders?: Readonly<Record<string, string>>;
  locationId?: string;
  locationVersion?: number;
  planId?: string;
  planVersion?: number;
  plan?: PlanCommand;
  memberId?: string;
  staffLoginId?: string;
};

export type CashSaleHandle = Readonly<{
  cashSale: DropInSale;
  frontDeskEmail: string;
  memberId: string;
  receiptAddress: string;
  paidAmount: string;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** A drop-in, a tax rule and a member at a new location, and the front desk who sells there. */
export async function createCashSale(playwright: PlaywrightApi): Promise<CashSaleHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft = blankDraft();
  try {
    await provision(staff, draft);
    const memberId = draft.memberId;
    if (!memberId) throw new Error('member was not created');
    return {
      cashSale: { memberName: draft.memberName, itemLabel: draft.itemLabel, quote: draft.quote },
      frontDeskEmail: draft.frontDeskEmail,
      memberId,
      receiptAddress: draft.receiptAddress,
      paidAmount: draft.paidAmount,
      remove: () => closeOut(staff, draft),
    };
  } catch (error) {
    try {
      await closeOut(staff, draft);
    } catch (teardown) {
      throw new AggregateError([error, teardown], 'cash-sale setup failed');
    }
    throw error;
  }
}

function blankDraft(): Draft {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  const memberName = `PW ${token}`;
  const price = euros(DROP_IN_PRICE);
  const priced = charge(DROP_IN_PRICE, MEMBERSHIP_RATE, PRICES_INCLUDE_TAX);
  return {
    memberName,
    itemLabel: `${memberName} ${DOT} ${price}`,
    quote: quoteFor(memberName, price, priced.tax, priced.total),
    frontDeskEmail: `pw-desk-${token}@example.test`,
    frontDeskName: `PW desk ${token}`,
    receiptAddress: `pw-receipt-${token}@example.test`,
    paidAmount: euros(priced.total),
  };
}

function quoteFor(memberName: string, price: string, tax: number, total: number): TillQuote {
  return {
    line: `1 ${MULTIPLY} ${memberName}`,
    rateLine: `${price} ${DOT} tax ${MEMBERSHIP_RATE / 100}%`,
    tax: `Tax ${euros(tax)}`,
    total: `Total ${euros(total)}`,
  };
}

function charge(price: number, rateBasis: number, pricesIncludeTax: boolean): { tax: number; total: number } {
  const tax = taxMinor(price, rateBasis, pricesIncludeTax);
  return { tax, total: pricesIncludeTax ? price : price + tax };
}

function taxMinor(price: number, rateBasis: number, pricesIncludeTax: boolean): number {
  const denominator = pricesIncludeTax ? TAX_BASIS + rateBasis : TAX_BASIS;
  return halfUp(price * rateBasis, denominator);
}

function halfUp(numerator: number, denominator: number): number {
  if (numerator <= 0 || denominator <= 0) return 0;
  return Math.floor((numerator * 2 + denominator) / (denominator * 2));
}

function euros(minor: number): string {
  const cents = minor % 100;
  const whole = Math.floor(minor / 100);
  return `€${whole}.${String(cents).padStart(2, '0')}`;
}

async function provision(staff: APIRequestContext, draft: Draft): Promise<void> {
  const organiser = await signInLocalOrganiser(staff);
  const api: StaffApi = { staff, staffHeaders: organiser.authHeaders };
  draft.staffHeaders = api.staffHeaders;
  const location = await createLocation(api, draft.memberName);
  draft.locationId = location.id;
  draft.locationVersion = location.version;
  await waitUntilDeskOn(staff, location.id);
  await saveTaxRule(api, location.id);
  const plan = planCommand(draft.memberName, location.id);
  draft.plan = plan;
  const created = await createPlan(api, plan);
  draft.planId = created.id;
  draft.planVersion = created.version;
  const member = await createMember(api, draft.memberName, memberEmail(draft.frontDeskEmail), location.id);
  draft.memberId = member.id;
  const login = await inviteFrontDesk(api, draft, location.id);
  draft.staffLoginId = login.id;
}

function memberEmail(frontDeskEmail: string): string {
  return frontDeskEmail.replace('pw-desk-', 'pw-');
}

function planCommand(name: string, locationId: string): PlanCommand {
  return {
    name,
    kind: DROP_IN,
    locationIds: [locationId],
    prices: [{ locationId, amount: DROP_IN_PRICE, currency: CURRENCY_EUR }],
    trialDays: 0,
    anyOpenHours: true,
    active: true,
  };
}

async function createLocation(api: StaffApi, name: string): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name, address: LOCATION_ADDRESS, timeZone: DUBLIN, currency: CURRENCY_EUR },
  });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${LOCATION_PATH}`));
}

async function waitUntilDeskOn(request: APIRequestContext, locationId: string): Promise<void> {
  const deadline = Date.now() + FLAG_WAIT_MS;
  let on = deskIsOn(await featureLocations(request), locationId);
  while (!on && Date.now() < deadline) {
    await pause(FLAG_POLL_MS);
    on = deskIsOn(await featureLocations(request), locationId);
  }
  if (!on)
    throw new Error(
      `Point of sale or Billing is not on at ${locationId}. GYM_EXTRAS_FLAG=on needs both on for every location.`,
    );
}

function pause(ms: number): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, ms);
  });
}

async function featureLocations(request: APIRequestContext): Promise<Record<string, Record<string, boolean>>> {
  const response = await request.get(FEATURE_LOCATIONS_PATH);
  return expectSchema(featureLocationsSchema, await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`));
}

function deskIsOn(locations: Record<string, Record<string, boolean>>, locationId: string): boolean {
  const flags = locations[locationId];
  return DESK_FLAGS.every(flag => flags?.[flag] === true);
}

async function saveTaxRule(api: StaffApi, locationId: string): Promise<void> {
  const response = await api.staff.put(`${SETTINGS_PATH}/${locationId}`, {
    headers: api.staffHeaders,
    data: {
      pricesIncludeTax: PRICES_INCLUDE_TAX,
      taxRates: { membership: MEMBERSHIP_RATE, sale: SALE_RATE },
      retryDays: RETRY_DAYS,
      methods: [CARD],
    },
  });
  const saved = expectSchema(settingsSchema, await requireJson(response, `PUT ${SETTINGS_PATH}/${locationId}`));
  const stored =
    saved.pricesIncludeTax === PRICES_INCLUDE_TAX &&
    saved.taxRates.membership === MEMBERSHIP_RATE &&
    saved.taxRates.sale === SALE_RATE;
  if (!stored) throw new Error(`tax rule at ${locationId} was not stored as set`);
}

async function createPlan(api: StaffApi, body: PlanCommand): Promise<{ id: string; version: number }> {
  const response = await api.staff.post(PLAN_PATH, { headers: api.staffHeaders, data: body });
  return expectSchema(versionedSchema, await requireJson(response, `POST ${PLAN_PATH}`));
}

async function createMember(
  api: StaffApi,
  name: string,
  email: string,
  homeLocationId: string,
): Promise<{ id: string }> {
  const response = await api.staff.post(MEMBER_PATH, {
    headers: api.staffHeaders,
    data: { name, email, homeLocationId, athleteId: athleteIdFor(email) },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${MEMBER_PATH}`));
}

function athleteIdFor(email: string): string {
  const hex = createHash('sha256').update(email.toLowerCase()).digest('hex');
  return `${ACCOUNT_SUBJECT_PREFIX}${hex}`;
}

async function inviteFrontDesk(api: StaffApi, draft: Draft, locationId: string): Promise<{ id: string }> {
  const response = await api.staff.post(STAFF_PATH, {
    headers: api.staffHeaders,
    data: {
      email: draft.frontDeskEmail,
      displayName: draft.frontDeskName,
      role: FRONT_DESK,
      locationIds: [locationId],
    },
  });
  return expectSchema(idSchema, await requireJson(response, `POST ${STAFF_PATH}`));
}

async function closeOut(staff: APIRequestContext, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  try {
    const api = staffApi(staff, draft);
    await attempt(() => deactivatePlan(api, draft), problems);
    await attempt(() => eraseMember(api, draft.memberId), problems);
    await attempt(() => removeFrontDesk(api, draft.staffLoginId), problems);
    await attempt(() => closeOwnedLocation(api, draft), problems);
    if (problems.length > 0) throw new AggregateError(problems, 'cash-sale teardown failed');
  } finally {
    await staff.dispose();
  }
}

function staffApi(staff: APIRequestContext, draft: Draft): StaffApi | undefined {
  if (!draft.staffHeaders) return undefined;
  return { staff, staffHeaders: draft.staffHeaders };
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

async function removeFrontDesk(api: StaffApi | undefined, staffLoginId: string | undefined): Promise<void> {
  if (!api || !staffLoginId) return;
  const response = await api.staff.delete(`${STAFF_PATH}/${staffLoginId}`, { headers: api.staffHeaders });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`DELETE ${STAFF_PATH}/${staffLoginId} → ${response.status()}\n${await response.text()}`);
}

async function closeOwnedLocation(api: StaffApi | undefined, draft: Draft): Promise<void> {
  if (!api || !draft.locationId || draft.locationVersion === undefined) return;
  const response = await api.staff.post(`${LOCATION_PATH}/${draft.locationId}/close`, {
    headers: api.staffHeaders,
    data: { version: draft.locationVersion },
  });
  if (response.ok() || response.status() === 404) return;
  throw new Error(`POST close ${draft.locationId} → ${response.status()}\n${await response.text()}`);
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
