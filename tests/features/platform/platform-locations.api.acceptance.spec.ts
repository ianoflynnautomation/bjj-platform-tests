// spec: specs/features/platform.md
// seed: tests/agents/seed.spec.ts
import { test, expect } from '@api/fixtures';
import type { APIRequestContext } from '@playwright/test';
import { listAdminCompetitions } from '@api/features/competitions/competition-admin.service';
import { getOrganisation, listLocations } from '@api/features/organisation/organisation.service';
import {
  API_ROUTES,
  featureSwitchedOnGiven,
  newLocalApiContext,
  readAllPages,
  signInLocalOrganiser,
} from '@api/support';
import { withPublishedProduct, type PublishedProduct } from '../stores/published-product';
import {
  SEEDED_BOOTSTRAP_LOCATION,
  SEEDED_COMPETITION_SLUGS,
  SEEDED_NEW_YORK_LOCATION,
  SEEDED_ORDER_NUMBERS,
  SEEDED_PUBLISHED_PRODUCT_NAMES,
} from './seeded';

// Spec 007 slice 4. The API exposes a location on competitions and products, not on sign-ups or orders, so those two
// are checked as present; the app's T2 migration test owns the location they carry.

type Headers = Readonly<Record<string, string>>;

async function readJson(
  request: APIRequestContext,
  path: string,
  headers: Headers = {},
  params: Readonly<Record<string, string>> = {},
): Promise<unknown> {
  // Playwright replaces a path's own query with `params`, so every query value goes through `params`.
  const response = await request.get(path, { headers: { ...headers }, params: { pageSize: '100', ...params } });
  expect(response.ok(), `${path} → ${response.status()}`).toBe(true);
  return response.json();
}

type Named = Readonly<{ name?: string; slug?: string; number?: string; locationId?: string | null }>;
type NamedPage = Readonly<{ data: Named[]; pagination: { hasNextPage: boolean } }>;
const dataOf = (body: unknown): readonly Named[] => (body as { data: Named[] }).data;

test.describe('Platform locations API acceptance', { tag: ['@platform', '@api'] }, () => {
  const givenSwitchedOn = featureSwitchedOnGiven('Merch');

  test(
    'client should find the seeded records present after start-up, each naming a location',
    { tag: ['@acceptance', '@local-sign-in'] },
    async ({ playwright }) => {
      const api = await newLocalApiContext(playwright);
      try {
        const organiser = await signInLocalOrganiser(api);

        await test.step('Given the API has started on the test seed', () => {
          test.info().annotations.push({ type: 'seed', description: 'default acceptance seed' });
        });

        const records =
          await test.step("When a client reads the seeded competitions, the finished competition's sign-ups, the catalogue and the seeded orders", async () => {
            const competitions = await listAdminCompetitions(api, organiser.authHeaders);
            const finished = competitions.find(c => c.slug === 'acceptance-finished');
            const competitors = finished
              ? dataOrList(await readJson(api, `${API_ROUTES.competition}/${finished.id}/competitor`))
              : [];
            const products = await readAllPages(
              async page =>
                (await readJson(api, `${API_ROUTES.products}/admin`, organiser.authHeaders, {
                  page: String(page),
                })) as NamedPage,
            );
            const dispatched = dataOf(
              await readJson(api, `${API_ROUTES.order}/admin`, organiser.authHeaders, { status: 'DISPATCHED' }),
            );
            const refunded = dataOf(
              await readJson(api, `${API_ROUTES.order}/admin`, organiser.authHeaders, { status: 'REFUNDED' }),
            );
            const locations = await listLocations(api, organiser.authHeaders);
            return { competitions, competitors, products, orders: [...dispatched, ...refunded], locations };
          });

        await test.step('Then each of those records is present', () => {
          expect(records.competitions.map(c => c.slug)).toEqual(expect.arrayContaining([...SEEDED_COMPETITION_SLUGS]));
          expect(records.competitors.length, "the finished competition's confirmed sign-ups").toBeGreaterThan(0);
          expect(records.products.map(p => p.name)).toEqual(
            expect.arrayContaining([...SEEDED_PUBLISHED_PRODUCT_NAMES]),
          );
          expect(records.orders.map(o => o.number)).toEqual(expect.arrayContaining([...SEEDED_ORDER_NUMBERS]));
        });

        await test.step("And each seeded competition and product names one of the organisation's locations", () => {
          const known = new Set(records.locations.map(l => l.id));
          const seededCompetitions = records.competitions.filter(c =>
            (SEEDED_COMPETITION_SLUGS as readonly string[]).includes(c.slug),
          );
          for (const competition of seededCompetitions) {
            expect(known.has(competition.locationId), `${competition.slug} names a known location`).toBe(true);
          }
          const seededProducts = records.products.filter(p =>
            (SEEDED_PUBLISHED_PRODUCT_NAMES as readonly string[]).includes(p.name ?? ''),
          );
          for (const product of seededProducts) {
            expect(known.has(product.locationId ?? ''), `${product.name} names a known location`).toBe(true);
          }
        });

        await test.step('And a second start has not duplicated the organisation or its bootstrap location', async () => {
          expect((await getOrganisation(api)).name).toBeTruthy();
          const bootstrap = records.locations.filter(l => l.name === SEEDED_BOOTSTRAP_LOCATION.name);
          expect(bootstrap.map(l => l.id)).toEqual([SEEDED_BOOTSTRAP_LOCATION.id]);
        });
      } finally {
        await api.dispose();
      }
    },
  );

  test(
    'client should be refused a checkout that spans two locations',
    { tag: ['@acceptance', '@merch-on', '@local-sign-in'] },
    async ({ playwright, request }) => {
      await test.step('Given merch is switched on', () => {
        givenSwitchedOn();
      });

      await withPublishedProduct(playwright, async dublin => {
        await withPublishedProduct(
          playwright,
          async newYork => {
            await expectMixedBasketRefused(request, dublin, newYork);
          },
          SEEDED_NEW_YORK_LOCATION.id,
        );
      });
    },
  );
});

function dataOrList(body: unknown): readonly unknown[] {
  if (Array.isArray(body)) return body;
  const data = (body as { data?: unknown }).data;
  if (Array.isArray(data)) return data;
  // Competitors grouped by division: count every competitor in every division.
  const divisions = (body as { divisions?: { competitors?: unknown[] }[] }).divisions ?? [];
  return divisions.flatMap(d => d.competitors ?? []);
}

async function expectMixedBasketRefused(
  request: APIRequestContext,
  dublin: PublishedProduct,
  newYork: PublishedProduct,
): Promise<void> {
  await test.step('And two published products belong to two different locations', () => {
    expect(dublin.id).not.toBe(newYork.id);
  });

  const listed = await test.step('When a shopper opens the shop', async () =>
    dataOf(await readJson(request, API_ROUTES.products)).map(p => p.slug));

  const response = await test.step('And a client checks out a basket that contains both products', () =>
    request.post(API_ROUTES.order, {
      data: {
        lines: [dublin, newYork].map(product => ({
          productId: product.id,
          sizeId: 'M',
          quantity: 1,
          unitPriceCents: product.priceCents,
        })),
        email: 'pw-two-locations@example.ie',
        address: { name: 'PW Buyer', line1: '1 Main Street', town: 'Dublin', county: 'Dublin', country: 'IE' },
        deliveryCents: 0,
        acceptTerms: true,
      },
    }));

  await test.step('Then the shop lists the published products', () => {
    expect(listed).toEqual(expect.arrayContaining([dublin.slug, newYork.slug]));
  });

  await test.step('And the checkout is refused because the products belong to different locations', async () => {
    expect(response.ok(), await response.text()).toBe(false);
    expect([400, 409, 422]).toContain(response.status());
  });

  await test.step('And no stock is held', async () => {
    expect(await dublin.availableIn('M')).toBe(dublin.stock['M']);
    expect(await newYork.availableIn('M')).toBe(newYork.stock['M']);
  });
}
