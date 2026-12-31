import { faker } from '@faker-js/faker';
import { expect, type APIRequestContext, type PlaywrightWorkerArgs } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { TIMEOUTS } from '@shared/config/timeouts';
import { closeOwnLocation, LOCATION_ADDRESS, requireJson, type StaffApi, waitForFlags } from './own-location';

// Billing off at one temporary location (`@billing-off`). The switch is one record for the organisation, so it moves
// from every location to every open location except this test's own, and back again when the test ends. Nothing else
// may run against the stack meanwhile: a location created then would have Billing off too.

const FEATURE_ADMIN_PATH = '/api/v1/feature/admin';
const LOCATION_PATH = '/api/v1/organisation/admin/location';
const FEATURE_LOCATIONS_PATH = '/api/v1/featureflag/locations';

const BILLING = 'Billing';
const SCOPE_ALL = 'allLocations';
const SCOPE_CHOSEN = 'chosenLocations';
const STATE_OPEN = 'open';
const DUBLIN = 'Europe/Dublin';
const CURRENCY_EUR = 'EUR';
const PAGE_SIZE = 100;
const TOKEN_LENGTH = 12;
/** The flag list is cached for 30s on each copy of the API. */
const FLAG_WAIT_MS = 41_000;
const FLAG_POLL_MS = 1_000;
/** Long enough to ride out the API restarting while the switch has to go back. */
const RESTORE_WAIT_MS = 60_000;

const MANUAL_FIX = 'Set Billing back to every location by hand at /admin/features.';

const featureRowSchema = z.looseObject({
  feature: z.string(),
  scope: z.string(),
  agent: z.boolean(),
  version: z.number(),
});
const featureRowsSchema = z.array(featureRowSchema);
const versionedSchema = z.object({ id: z.string().min(1), version: z.number() });
const locationPageSchema = z.looseObject({
  data: z.array(z.looseObject({ id: z.string().min(1), state: z.string() })),
});
const featureLocationsSchema = z.record(z.string(), z.record(z.string(), z.boolean()));

type Versioned = z.infer<typeof versionedSchema>;
type BillingRow = z.infer<typeof featureRowSchema>;
type Cleanup = () => Promise<void>;
type Draft = {
  location?: Versioned;
  /** Set before the switch is written, so a write whose answer is lost is still undone. */
  narrowed: boolean;
  cleanups: Cleanup[];
};

/** A location this test made, the only one with Billing off. */
export type BillingOffLocation = Readonly<{
  locationId: string;
  name: string;
  currency: string;
  timeZone: string;
  /** The organiser's API, for the records the test creates at this location. */
  api: StaffApi;
  /** Throws unless the API says Billing is off here and on at every other open location. */
  confirmBillingOff: () => Promise<void>;
  /** Puts Billing back on at every location before the test ends, and waits until the API says it is on here. */
  switchBillingOn: () => Promise<void>;
  /** Removes a record made at this location. Runs after Billing is back on everywhere, and before the location closes. */
  afterRestore: (cleanup: Cleanup) => void;
}>;

export type BillingOffLocationHandle = Readonly<{
  billingOffLocation: BillingOffLocation;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/**
 * A new `PW` location with Billing off there and on everywhere else. Refuses, changing nothing, unless Billing starts
 * on at every location. `remove` puts the switch back first, also after a failed setup.
 */
export async function createBillingOffLocation(playwright: PlaywrightApi): Promise<BillingOffLocationHandle> {
  const staff = await newLocalApiContext(playwright);
  const draft: Draft = { narrowed: false, cleanups: [] };
  let api: StaffApi | undefined;
  try {
    api = { staff, staffHeaders: (await signInLocalOrganiser(staff)).authHeaders };
    const billingOffLocation = await provision(api, draft);
    const provisioned = api;
    return { billingOffLocation, remove: () => closeOut(staff, provisioned, draft) };
  } catch (error) {
    try {
      await closeOut(staff, api, draft);
    } catch (teardown) {
      // The messages are joined so that a failed restore still shows its manual fix.
      throw new AggregateError([error, teardown], `billing-off setup failed\n${String(error)}\n${String(teardown)}`);
    }
    throw error;
  }
}

async function provision(api: StaffApi, draft: Draft): Promise<BillingOffLocation> {
  // Read before anything is made: from any other state there is nothing safe to put back.
  const before = await readBillingRow(api);
  if (before.scope !== SCOPE_ALL) {
    throw new Error(`Billing is "${before.scope}", not "${SCOPE_ALL}", so nothing was changed. ${MANUAL_FIX}`);
  }
  const name = `PW ${faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' })}`;
  const created = await api.staff.post(LOCATION_PATH, {
    headers: api.staffHeaders,
    data: { name, address: LOCATION_ADDRESS, timeZone: DUBLIN, currency: CURRENCY_EUR },
  });
  draft.location = expectSchema(versionedSchema, await requireJson(created, `POST ${LOCATION_PATH}`));
  const locationId = draft.location.id;
  await narrowBillingAwayFrom(api, draft, locationId);
  const confirmBillingOff = (): Promise<void> => waitUntilBillingOffOnlyAt(api, locationId);
  await confirmBillingOff();
  return {
    locationId,
    name,
    currency: CURRENCY_EUR,
    timeZone: DUBLIN,
    api,
    confirmBillingOff,
    switchBillingOn: async () => {
      await restoreBilling(api);
      await waitForFlags(api.staff, locationId, [BILLING]);
    },
    afterRestore: cleanup => {
      draft.cleanups.push(cleanup);
    },
  };
}

async function narrowBillingAwayFrom(api: StaffApi, draft: Draft, locationId: string): Promise<void> {
  const others = (await readOpenLocationIds(api)).filter(id => id !== locationId);
  const row = await readBillingRow(api);
  if (row.scope !== SCOPE_ALL) throw new Error(`Billing changed to "${row.scope}" during setup. ${MANUAL_FIX}`);
  draft.narrowed = true;
  await writeBilling(api, row, { scope: SCOPE_CHOSEN, locationIds: others });
}

async function readBillingRow(api: StaffApi): Promise<BillingRow> {
  const response = await api.staff.get(FEATURE_ADMIN_PATH, { headers: api.staffHeaders });
  const rows = expectSchema(featureRowsSchema, await requireJson(response, `GET ${FEATURE_ADMIN_PATH}`));
  const row = rows.find(item => item.feature === BILLING);
  if (!row) throw new Error(`no ${BILLING} row on the features page`);
  return row;
}

async function writeBilling(
  api: StaffApi,
  row: BillingRow,
  next: Readonly<{ scope: string; locationIds?: readonly string[] }>,
): Promise<void> {
  const path = `${FEATURE_ADMIN_PATH}/${BILLING}`;
  const response = await api.staff.put(path, {
    headers: api.staffHeaders,
    data: { ...next, agent: row.agent, version: row.version, confirmImpact: true },
  });
  await requireJson(response, `PUT ${path}`);
}

async function readOpenLocationIds(api: StaffApi): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; ; page += 1) {
    const response = await api.staff.get(LOCATION_PATH, {
      headers: api.staffHeaders,
      params: { page, pageSize: PAGE_SIZE },
    });
    const { data } = expectSchema(locationPageSchema, await requireJson(response, `GET ${LOCATION_PATH}`));
    ids.push(...data.filter(item => item.state.toLowerCase() === STATE_OPEN).map(item => item.id));
    if (data.length < PAGE_SIZE) return ids;
  }
}

async function waitUntilBillingOffOnlyAt(api: StaffApi, locationId: string): Promise<void> {
  const open = await readOpenLocationIds(api);
  await expect
    .poll(
      async () => {
        const response = await api.staff.get(FEATURE_LOCATIONS_PATH, { timeout: TIMEOUTS.action });
        const flags = expectSchema(
          featureLocationsSchema,
          await requireJson(response, `GET ${FEATURE_LOCATIONS_PATH}`),
        );
        return {
          here: flags[locationId]?.[BILLING],
          othersOff: open.filter(id => id !== locationId && flags[id]?.[BILLING] !== true),
        };
      },
      {
        message: 'Billing not off at the new location alone',
        intervals: [FLAG_POLL_MS],
        timeout: FLAG_WAIT_MS,
      },
    )
    .toEqual({ here: false, othersOff: [] });
}

/**
 * Writes `allLocations` with the version read now, and reads it back. It writes at least once even when the row already
 * reads `allLocations`: a narrowing write that timed out here may not have been stored yet, and the new version makes it
 * a conflict when it arrives. A write that is refused, or whose answer is lost, is tried again from a fresh read.
 */
async function restoreBilling(api: StaffApi): Promise<void> {
  let written = false;
  try {
    await expect(async () => {
      const row = await readBillingRow(api);
      if (!written || row.scope !== SCOPE_ALL) {
        await writeBilling(api, row, { scope: SCOPE_ALL });
        written = true;
      }
      expect((await readBillingRow(api)).scope).toBe(SCOPE_ALL);
    }).toPass({ timeout: RESTORE_WAIT_MS });
  } catch (error) {
    throw new Error(`BILLING WAS NOT RESTORED. ${MANUAL_FIX}\n${String(error)}`, { cause: error });
  }
}

/** The switch goes back first, so that no later failure can leave it narrowed. */
async function closeOut(staff: APIRequestContext, api: StaffApi | undefined, draft: Draft): Promise<void> {
  const problems: unknown[] = [];
  const attempt = async (action: Cleanup): Promise<void> => {
    try {
      await action();
    } catch (error) {
      problems.push(error);
    }
  };
  try {
    if (api) {
      if (draft.narrowed) await attempt(() => restoreBilling(api));
      for (const cleanup of draft.cleanups) await attempt(cleanup);
      await attempt(() => closeOwnLocation(api, draft.location));
    }
    if (problems.length > 0) {
      throw new AggregateError(problems, `billing-off teardown failed\n${problems.map(String).join('\n')}`);
    }
  } finally {
    await staff.dispose();
  }
}
