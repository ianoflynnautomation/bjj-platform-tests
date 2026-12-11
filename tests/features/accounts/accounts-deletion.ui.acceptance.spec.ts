// spec: specs/features/accounts.md
// seed: tests/agents/seed.spec.ts
import { test, accountsTestConfig } from './fixtures';
import {
  expectProblem,
  featureSwitchedOnGiven,
  newLocalApiContext,
  ProblemType,
  requestOwnAccount,
} from '@api/support';
import { squash } from '@squash/annotations';
import { waitUntilApiAcceptsSignIn } from './sign-in-again';

test.use(accountsTestConfig);

/** Competitor details the account starts with, saved through the API (male, blue belt, born 1990-05-15). */
const ACCOUNT_WITH_DETAILS = { gender: 'MALE', belt: 'BLUE', dateOfBirth: '1990-05-15' } as const;

// Deleting an account. Each account is a fresh `pw-<token>@example.test` one the scenario deletes itself.
test.describe('Accounts Deletion UI acceptance', { tag: ['@accounts', '@ui', '@desktop', '@squash'] }, () => {
  const givenMerchSwitchedOn = featureSwitchedOnGiven('Merch');
  const givenCompetitionsSwitchedOn = featureSwitchedOnGiven('Competitions');

  // Deletes the account mid-test. The `unpaidOrder` fixture hides its product and ends the order's hold in teardown, then the
  // `account` fixture deletes the account this sign-in created (it tolerates the first one already gone). `@stripe-paid`:
  // the order is placed through the API with Stripe test keys, so it runs in `chromium-desktop-stripe` on local and docker only.
  test(
    'account holder should see no order from before deleting their account after creating it again with the same email',
    {
      tag: ['@acceptance', '@merch-on', '@local-sign-in', '@stripe-paid'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({
      playwright,
      namedAccount,
      unpaidOrder,
      accountsPage,
      accountSignInPage,
      accountDetailsPage,
      accountOrdersPage,
      accountOrderPage,
    }) => {
      await test.step('Given an account holder signed in with a fresh account that has placed an order, not yet paid', async () => {
        givenMerchSwitchedOn();
        await accountSignInPage.startSignedIn(namedAccount.session);
      });

      await test.step('And the order is listed in Orders in their account', async () => {
        await accountOrdersPage.goTo();
        // Readiness: times out when the order is missing, so the absence after the deletion is not vacuous.
        await accountOrdersPage.waitUntilListed(unpaidOrder.orderNumber);
      });

      await test.step('When the account holder deletes their account', async () => {
        await accountsPage.navigate();
        await accountDetailsPage.waitUntilDetailsShown();
        await accountDetailsPage.deleteAccount();
        await accountSignInPage.waitUntilAskedToSignIn();
      });

      await test.step('And the account holder signs in again with the same email and creates their account', async () => {
        // Setup, not the visitor's path: a fresh sign-in in the deletion's own second is refused (finding F13), so wait
        // until the API accepts one for this email. The probe writes nothing.
        await waitUntilApiAcceptsSignIn(playwright, namedAccount.email);
        await accountSignInPage.signInWithEmail(namedAccount.email);
        await accountDetailsPage.waitUntilCreateFormShown();
        await accountDetailsPage.createAccount('Again', 'Tester');
      });

      await test.step('And the account holder opens Orders in their account', async () => {
        await accountOrdersPage.goTo();
        await accountOrdersPage.waitUntilLoaded();
      });

      await test.step('Then the order placed before the deletion is not listed', async () => {
        await accountOrdersPage.expectOrderNotListed(unpaidOrder.orderNumber);
      });

      await test.step("And opening that order's address says it is not in this account", async () => {
        await accountOrderPage.goToNotInAccount(unpaidOrder.orderId);
        await accountOrderPage.expectNotInThisAccount();
      });
    },
  );

  test.describe('whose account has competitor details', () => {
    test.use({ accountProfile: ACCOUNT_WITH_DETAILS });

    // The scenario deletes the account itself; the `account` fixture's teardown tolerates an account already gone.
    test(
      'account holder should be signed out and their earlier session refused after deleting their account',
      {
        tag: ['@acceptance', '@competitions-on', '@local-sign-in'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ playwright, account, accountsPage, accountSignInPage, accountDetailsPage }) => {
        await test.step('Given an account holder signed in with a fresh account that has competitor details', async () => {
          givenCompetitionsSwitchedOn();
          await accountSignInPage.startSignedIn(account.session);
          await accountsPage.navigate();
          await accountDetailsPage.waitUntilDetailsShown();
        });

        await test.step('When the account holder deletes their account', async () => {
          await accountDetailsPage.deleteAccount();
        });

        // The response is read after the browser step, so its context stays open until then.
        const context = await newLocalApiContext(playwright);
        try {
          const earlier =
            await test.step("And a client requests the account's details with the token from before the deletion", () =>
              requestOwnAccount(context, account.token));

          await test.step('Then the visitor is offered to sign in to their account', async () => {
            await accountSignInPage.expectAskedToSignIn();
          });

          await test.step('And the request is refused as unauthorised', async () => {
            await expectProblem(earlier, 401, ProblemType.Unauthorized);
          });
        } finally {
          await context.dispose();
        }
      },
    );
  });
});
