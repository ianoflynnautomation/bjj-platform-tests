// spec: specs/features/accounts.md
// seed: tests/agents/seed.spec.ts
import { test, accountsTestConfig } from './fixtures';
import { SEEDED_ACCOUNT_SHOPPER, SEEDED_ORDER_GUEST, SEEDED_ORDER_SHOPPER } from './seeded';
import {
  expectProblem,
  featureSwitchedOnGiven,
  newLocalApiContext,
  ProblemType,
  requestOwnAccount,
} from '@api/support';
import { squash } from '@squash/annotations';

test.use(accountsTestConfig);

// The organiser's account tools. The account is a fresh `pw-<token>@example.test` one the scenario deletes itself; the
// `account` fixture's teardown tolerates it already being gone.
test.describe('Accounts Admin UI acceptance', { tag: ['@accounts', '@ui', '@desktop', '@squash'] }, () => {
  const givenEitherSwitchedOn = featureSwitchedOnGiven.any('Competitions', 'Merch');
  const givenMerchSwitchedOn = featureSwitchedOnGiven('Merch');

  test(
    'organiser should delete an account on request and find it no longer exists',
    {
      tag: ['@acceptance', '@local-sign-in', '@competitions-or-merch-on'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ playwright, namedAccount, organiser: _organiser, accountAdminPage }) => {
      await test.step('Given a fresh account with a name, created through the local account sign-in', () => {
        // The `namedAccount` fixture created and named it; `namedAccount.token` is the token the sign-in issued.
        givenEitherSwitchedOn();
      });

      await test.step('And the organiser is signed in', () => {
        // The `organiser` fixture seeded the local organiser session before the first page.
      });

      await test.step('And the organiser has found that account by its email in Accounts', async () => {
        await accountAdminPage.goTo();
        await accountAdminPage.searchFor(namedAccount.email);
        await accountAdminPage.waitUntilAccountShown();
      });

      await test.step('When the organiser deletes the account and confirms', async () => {
        await accountAdminPage.deleteAccountAndConfirm();
      });

      await test.step('Then the page says the account is deleted and its orders are kept for accounting', async () => {
        await accountAdminPage.expectDeletedNotice();
      });

      await test.step('And searching for the same email again says no account has it', async () => {
        await accountAdminPage.searchFor(namedAccount.email);
        await accountAdminPage.expectNotFoundNotice();
      });

      await test.step("And a request for the account's details with the account's token from before the deletion is refused as unauthorised", async () => {
        const context = await newLocalApiContext(playwright);
        try {
          await expectProblem(await requestOwnAccount(context, namedAccount.token), 401, ProblemType.Unauthorized);
        } finally {
          await context.dispose();
        }
      });
    },
  );

  test(
    "organiser should see an account's details and linked orders when searching its exact email",
    {
      tag: ['@acceptance', '@local-sign-in', '@merch-on'],
      annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ organiser: _organiser, accountAdminPage }) => {
      const shopper = SEEDED_ACCOUNT_SHOPPER;

      await test.step('Given the organiser is signed in', () => {
        givenMerchSwitchedOn();
        // The `organiser` fixture seeded the local organiser session before the first page.
      });

      await test.step('When the organiser opens Accounts in the admin area', async () => {
        await accountAdminPage.openAccountsTab();
      });

      await test.step('And the organiser searches for the account `shopper@acceptance.bjj-platform.test`', async () => {
        await accountAdminPage.searchFor(shopper.email);
        await accountAdminPage.waitUntilAccountShown();
      });

      await test.step("Then the account shows the email `shopper@acceptance.bjj-platform.test` and the shopper's name", async () => {
        await accountAdminPage.expectAccountEmail(shopper.email);
        await accountAdminPage.expectAccountName(`${shopper.firstName} ${shopper.lastName}`);
      });

      await test.step('And it says no competitor details were given', async () => {
        await accountAdminPage.expectNoCompetitorDetails();
      });

      await test.step('And it lists the orders `BJE-20260121-ACCNT1` and `BJE-20260110-GUEST1`', async () => {
        await accountAdminPage.expectOrderListed(SEEDED_ORDER_SHOPPER.number);
        await accountAdminPage.expectOrderListed(SEEDED_ORDER_GUEST.number);
      });

      await test.step('And it offers to delete the account and no way to change its details', async () => {
        await accountAdminPage.expectOnlyDeleteOffered();
      });
    },
  );
});
