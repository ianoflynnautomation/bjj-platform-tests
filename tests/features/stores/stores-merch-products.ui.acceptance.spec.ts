// spec: specs/features/shop.md
// seed: tests/agents/seed.spec.ts
import { expect, test, merchTestConfig } from './fixtures';
import { merchSwitchedOnGiven } from './merch-switched-on-ui';
import { SEEDED_PRODUCT_ARCHIVED_RASHGUARD, SEEDED_PRODUCT_WOMENS_HARP_RASHGUARD } from './seeded';
import { ONE_PIXEL_PNG } from '@api/features/stores/products-admin.service';
import { SHOP_ADMIN } from '@ui/pages/stores/stores.constants';
import { squash } from '@squash/annotations';

const { products } = SHOP_ADMIN;

test.use(merchTestConfig);

test.describe(
  'Stores UI acceptance: shop admin products',
  { tag: ['@stores', '@ui', '@desktop', '@merch-on', '@squash'] },
  () => {
    const givenSwitchedOn = merchSwitchedOnGiven();

    test(
      'organiser should save a new product as a draft that visitors cannot see',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productAdminPage, productToAdd, visitor, organiser: _organiser }) => {
        await test.step('Given the organiser is signed in with the local organiser sign-in', () => {
          // The `organiser` fixture signs in before the first page.
          givenSwitchedOn();
        });

        await test.step('When the organiser adds a rashguard with a price and stock in three sizes', async () => {
          await productAdminPage.openList();
          await productAdminPage.addProduct(productToAdd);
        });

        await test.step('And adds a photo to it', async () => {
          await productAdminPage.addPhoto(ONE_PIXEL_PNG);
        });

        await test.step('Then the shop admin lists it as a draft', async () => {
          await productAdminPage.openList();
          await productAdminPage.expectListedAs(productToAdd.name, products.draft);
        });

        await test.step('And its photo is shown in the editor', async () => {
          await productAdminPage.openFromList(productToAdd.name);
          await productAdminPage.expectOnePhoto();
        });

        await test.step('And a visitor opening Shop does not see it in the merch section', async () => {
          await visitor.storesPage.expectMerchCardAbsentOnShop(productToAdd.name);
        });

        await test.step('And a visitor opening its product address sees "Product not found"', async () => {
          await visitor.productPage.goToUnavailableProduct(productToAdd.slug);
          await visitor.productPage.expectProductNotFound();
        });
      },
    );

    test(
      'organiser should publish a product so visitors see it, and hide it so they no longer do',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productAdminPage, draftProduct, visitor, organiser: _organiser }) => {
        await test.step('Given the organiser is signed in with the local organiser sign-in', () => {
          // The `organiser` fixture signs in before the first page.
          givenSwitchedOn();
        });

        await test.step('And has a draft product with a photo', async () => {
          await productAdminPage.openEditor(draftProduct.id);
        });

        const openedWhilePublished = await test.step('When the organiser publishes it', async () => {
          await productAdminPage.publish();
          // The visitor looks now, before the next step hides it.
          await visitor.storesPage.goTo();
          await visitor.storesPage.openMerchProduct(draftProduct.name);
          return visitor.productPage.readName();
        });

        await test.step('And later hides it', async () => {
          await productAdminPage.hide();
        });

        await test.step('Then after publishing, a visitor sees it in the merch section and can open its page', () => {
          expect(openedWhilePublished).toBe(draftProduct.name);
        });

        await test.step('And after hiding, a visitor no longer sees it in the merch section and its page says "Product not found"', async () => {
          await visitor.storesPage.expectMerchCardAbsentOnShop(draftProduct.name);
          await visitor.productPage.goToUnavailableProduct(draftProduct.slug);
          await visitor.productPage.expectProductNotFound();
        });
      },
    );

    test.describe('with stock in three sizes', () => {
      test.use({ productStock: { S: 5, M: 5, L: 5 } });

      test(
        'organiser should see a size the shop shows as sold out straight after setting its stock to zero',
        {
          tag: ['@acceptance', '@local-sign-in'],
          annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
        },
        async ({ productAdminPage, publishedProduct, visitor, organiser: _organiser }) => {
          await test.step('Given the organiser is signed in with the local organiser sign-in', () => {
            // The `organiser` fixture signs in before the first page.
            givenSwitchedOn();
          });

          await test.step('And has published a product with stock in sizes S, M and L', async () => {
            // Reading it as a visitor also fills the shop's cache, so a stale copy would show below.
            expect(await publishedProduct.availableIn('M')).toBe(publishedProduct.stock['M']);
          });

          await test.step('When the organiser sets the stock of M to 0', async () => {
            await productAdminPage.openEditor(publishedProduct.id);
            await productAdminPage.setStock('M', 0);
          });

          await test.step('Then the stock table shows M with 0 available', async () => {
            await productAdminPage.expectAvailable('M', 0);
          });

          await test.step('And a visitor opening the product sees M marked sold out and cannot choose it', async () => {
            await visitor.productPage.goToPublishedProduct(publishedProduct.slug);
            await visitor.productPage.expectSizeSoldOut('M');
          });

          await test.step('And S and L can still be chosen', async () => {
            await visitor.productPage.expectSizeChoosable('S');
            await visitor.productPage.expectSizeChoosable('L');
          });
        },
      );
    });

    test(
      'organiser should see the hidden and draft products in the products list with their status',
      {
        tag: ['@acceptance', '@local-sign-in'],
        annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ productAdminPage, organiser: _organiser }) => {
        await test.step('Given the organiser is signed in (setup)', () => {
          givenSwitchedOn();
        });

        await test.step("When the organiser opens the shop admin's Products tab", async () => {
          await productAdminPage.openList();
        });

        await test.step('Then Archived Rashguard is listed as hidden, with a way to show it again', async () => {
          const { name } = SEEDED_PRODUCT_ARCHIVED_RASHGUARD;
          await productAdminPage.expectListedAs(name, products.hidden);
          // The row's "Manage" link leads to the button. Never press it: the product is shared.
          await productAdminPage.openFromList(name);
          await productAdminPage.expectOffersToShowAgain();
        });

        await test.step("And Women's Harp Rashguard is listed as a draft", async () => {
          await productAdminPage.openList();
          await productAdminPage.expectListedAs(SEEDED_PRODUCT_WOMENS_HARP_RASHGUARD.name, products.draft);
        });
      },
    );
  },
);
