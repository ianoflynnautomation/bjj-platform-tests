import { faker } from '@faker-js/faker';
import type { APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test';
import { newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { env } from '@shared/config';
import {
  addProductPhoto,
  createProduct,
  deleteDraftProduct,
  getAdminProduct,
  hideProduct,
  listEveryAdminProduct,
  type AdminProduct,
} from '@api/features/stores/products-admin.service';
import type { ProductToAdd } from '@ui/pages/stores/stores.types';
import { SEEDED_OPEN_LOCATION_ID } from './seeded';

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];
type Headers = Readonly<Record<string, string>>;

const TOKEN_LENGTH = 12;
const PRICE_CENTS = 3000;

/** A draft the test created with one photo: visitors cannot see it yet. */
export type DraftProduct = Readonly<{ id: string; slug: string; name: string }>;

const newToken = (): string => faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });

/** A draft is deleted. A published product cannot be, so it is hidden. */
async function takeAway(api: APIRequestContext, headers: Headers, { id, status }: AdminProduct): Promise<void> {
  if (status === 'DRAFT') await deleteDraftProduct(api, headers, id);
  if (status === 'PUBLISHED') await hideProduct(api, headers, id);
}

/**
 * Details of a product the organiser adds on the page. Whatever the page saved under its address name is taken away
 * after the test. A rashguard, because the admin list shows only the first 100 products and sorts rashguards first.
 */
export async function useProductToAdd(
  playwright: PlaywrightApi,
  use: (product: ProductToAdd) => Promise<void>,
): Promise<void> {
  const token = newToken();
  const slug = `pw-${token}`;
  try {
    await use({
      slug,
      name: `PW ${token}`,
      location: 'BJJ Éire',
      kind: 'Rashguard',
      price: '45.00',
      description: `Created by an acceptance test (${token}).`,
      stock: { S: 4, M: 6, L: 2 },
    });
  } finally {
    const api = await newLocalApiContext(playwright);
    try {
      const { authHeaders } = await signInLocalOrganiser(api);
      const saved = (await listEveryAdminProduct(api, authHeaders)).find(product => product.slug === slug);
      if (saved) await takeAway(api, authHeaders, saved);
    } finally {
      await api.dispose();
    }
  }
}

/** Creates a draft with one photo as the organiser, runs `use`, then takes the product away in whatever state it is. */
export async function withDraftProduct(
  playwright: PlaywrightApi,
  use: (product: DraftProduct) => Promise<void>,
): Promise<void> {
  const api = await newLocalApiContext(playwright);
  // The photo is a multipart upload: a context that defaults to a JSON content type would override its boundary.
  const upload = await playwright.request.newContext({
    baseURL: env.apiUrl,
    ignoreHTTPSErrors: env.acceptInvalidCerts,
  });
  try {
    const { authHeaders } = await signInLocalOrganiser(api);
    const token = newToken();
    const { id, slug, name } = await createProduct(api, authHeaders, {
      slug: `pw-${token}`,
      locationId: SEEDED_OPEN_LOCATION_ID,
      name: `PW ${token}`,
      kind: 'T_SHIRT',
      description: `Created by an acceptance test (${token}).`,
      priceCents: PRICE_CENTS,
      sizes: [{ id: 'M', stock: 5 }],
    });
    try {
      await addProductPhoto(upload, authHeaders, id);
      await use({ id, slug, name });
    } finally {
      await takeAway(api, authHeaders, await getAdminProduct(api, authHeaders, id));
    }
  } finally {
    await upload.dispose();
    await api.dispose();
  }
}
