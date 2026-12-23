// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { squash } from '@squash/annotations';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

test.describe('Gym UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'member should join the waitlist when a class is full',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ bookingsPage, fullClass }) => {
      await test.step('Given a class with one place left', async () => {
        await bookingsPage.openAs(fullClass.first);
        await bookingsPage.waitForAPlaceLeft(fullClass.className);
      });

      await test.step('When a member books it', async () => {
        await bookingsPage.book(fullClass.className);
      });

      await test.step('And a second member asks for a place', async () => {
        await bookingsPage.openAs(fullClass.second);
        await bookingsPage.askForPlace(fullClass.className);
      });

      await test.step('And the second member chooses to join the waitlist', async () => {
        await bookingsPage.expectNotListedInYourBookings(fullClass.className);
        await bookingsPage.joinWaitlist(fullClass.className);
      });

      await test.step('Then the first member holds the place', async () => {
        await bookingsPage.openAs(fullClass.first);
        await bookingsPage.expectHoldsThePlace(fullClass.className);
      });

      await test.step('And the second member was told the class is full', async () => {
        await bookingsPage.openAs(fullClass.second);
        await bookingsPage.expectToldTheClassIsFull(fullClass.className);
      });

      await test.step('And the second member is first on the waitlist', async () => {
        await bookingsPage.expectFirstOnTheWaitlist(fullClass.className);
      });
    },
  );

  test(
    'front desk should see the total with tax after selling a drop-in for cash',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ tillPage, cashSale }) => {
      await test.step('Given Point of sale is on and Billing is on', async () => {
        await tillPage.open();
        await tillPage.waitUntilDropInCanBeSold(cashSale.itemLabel);
      });

      await test.step('And front desk is signed in at the till', async () => {
        await tillPage.waitSignedIn();
      });

      await test.step('When they sell a drop-in to a member', async () => {
        await tillPage.sellDropIn(cashSale);
      });

      await test.step('And they take cash', async () => {
        await tillPage.takeCash();
      });

      await test.step('Then the till showed the drop-in, the tax and the total before payment', async () => {
        await tillPage.expectShowedDropInTaxAndTotal(cashSale.quote);
      });

      await test.step('And the sale shows as paid by cash', async () => {
        await tillPage.expectPaidByCash();
      });
    },
  );

  test(
    'member should see a desk sale in their billing',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ tillPage, memberBillingPage, deskSale }) => {
      await test.step('Given front desk completed a cash sale to a member at the till', async () => {
        await tillPage.open();
        await tillPage.waitUntilDropInCanBeSold(deskSale.itemLabel);
        await tillPage.sellDropIn(deskSale);
        await tillPage.takeCash();
      });

      await test.step('When front desk emails the receipt to an address they type', async () => {
        await tillPage.emailReceipt(deskSale.receiptAddress);
      });

      await test.step("And the owner opens that member's billing", async () => {
        await memberBillingPage.openAsOwner(deskSale);
      });

      await test.step('Then the till says the receipt was sent', async () => {
        await tillPage.expectReceiptSent();
      });

      await test.step("And the sale's invoice and cash payment are listed in the member's billing", async () => {
        await memberBillingPage.expectListsInvoiceAndCashPayment(deskSale);
      });
    },
  );
});
