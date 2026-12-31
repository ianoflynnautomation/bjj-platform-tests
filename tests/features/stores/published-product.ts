import { faker } from '@faker-js/faker';
import { newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { env } from '@shared/config';
import {
  addProductPhoto,
  createProduct,
  deleteDraftProduct,
  hideProduct,
  publishProduct,
  updateProduct,
  type NewProduct,
} from '@api/features/stores/products-admin.service';
import { getProductBySlug } from '@api/features/stores/products.service';
import { productSchema } from '@api/features/stores/products.schemas';
import { SEEDED_OPEN_LOCATION_ID } from './seeded';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

const TOKEN_LENGTH = 12;
const DEFAULT_PRICE_CENTS = 3000;
const DEFAULT_STOCK = 5;

/** Stock per size, for example `{ M: 5 }`. */
export type SizeStock = Readonly<Record<string, number>>;

/** One size, M, with 5 in stock: what a test's product has unless it asks for other sizes. */
export const DEFAULT_SIZES: SizeStock = { M: DEFAULT_STOCK };

/** A product the test created and published as the organiser. It is hidden again after the test. */
export type PublishedProduct = Readonly<{
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  /** Stock the organiser set per size. */
  stock: SizeStock;
  /** The organiser sets a new price (`PUT /product/admin/{id}`). Applies to new checkouts only. */
  changePrice: (priceCents: number) => Promise<void>;
  /** The organiser sets the stock of size M to 0 (`PUT /product/admin/{id}`). */
  sellOut: () => Promise<void>;
  /** What visitors can still buy in a size, as the public product route reports it (`GET /product/<slug>`). */
  availableIn: (size: string) => Promise<number>;
}>;

/**
 * Signs in as the organiser (its own API session; the browser stays a visitor), creates a product, adds the one photo it needs, publishes it, runs `use`, then hides it (a published
 * product cannot be deleted; hiding takes it off sale, also when the test failed). The name is `PW <token>` and the slug
 * `pw-<token>`, so it matches no seeded search term. `stock` gives its sizes; it sells from `locationId`. By default: size M with 5 in stock, at the seeded open location BJJ Éire.
 */
export async function withPublishedProduct(
  playwright: PlaywrightApi,
  use: (product: PublishedProduct) => Promise<void>,
  locationId: string = SEEDED_OPEN_LOCATION_ID,
  stock: SizeStock = DEFAULT_SIZES,
): Promise<void> {
  const api = await newLocalApiContext(playwright);
  // The photo is a multipart upload: a context that defaults to a JSON content type would override its boundary.
  const upload = await playwright.request.newContext({
    baseURL: env.apiUrl,
    ignoreHTTPSErrors: env.acceptInvalidCerts,
  });
  try {
    const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
    const draft: NewProduct = {
      slug: `pw-${token}`,
      locationId,
      name: `PW ${token}`,
      kind: 'T_SHIRT',
      description: `Created by an acceptance test (${token}).`,
      priceCents: DEFAULT_PRICE_CENTS,
      sizes: Object.entries(stock).map(([id, left]) => ({ id, stock: left })),
    };
    const organiser = await signInLocalOrganiser(api);
    const created = await createProduct(api, organiser.authHeaders, draft);
    let published = false;
    try {
      const photo = await addProductPhoto(upload, organiser.authHeaders, created.id);
      let version = (await publishProduct(api, organiser.authHeaders, created.id)).version;
      published = true;
      let current = draft;
      const save = async (change: Partial<NewProduct>): Promise<void> => {
        current = { ...current, ...change };
        version = (
          await updateProduct(api, organiser.authHeaders, created.id, { ...current, photos: [photo], version })
        ).version;
      };
      await use({
        id: created.id,
        slug: draft.slug,
        name: draft.name,
        priceCents: draft.priceCents,
        stock,
        changePrice: priceCents => save({ priceCents }),
        sellOut: () => save({ sizes: [{ id: 'M', stock: 0 }] }),
        availableIn: async size => {
          const product = await getProductBySlug(api, productSchema, draft.slug);
          const found = product.sizes.find(entry => entry.id === size);
          if (found === undefined) throw new Error(`Product ${draft.slug} has no size ${size}.`);
          return found.available;
        },
      });
    } finally {
      // A product that never got published is still a draft: delete it. A published one is hidden.
      if (published) await hideProduct(api, organiser.authHeaders, created.id);
      else await deleteDraftProduct(api, organiser.authHeaders, created.id);
    }
  } finally {
    await upload.dispose();
    await api.dispose();
  }
}
