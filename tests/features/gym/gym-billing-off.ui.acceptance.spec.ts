// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { GYM_PRIVATE_LESSON_MAIL } from '@ui/pages/gym/gym.constants';
import { expectMailReceived } from '@ui/support';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

// Each test here moves the organisation's one Billing switch off a location it creates, so these run only in the
// `@billing-off` project (`npm run test:billing-off`), one at a time.
test.describe('Gym Billing-off UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  const expectBillingOn = featureSwitchedOnGiven('Billing');

  test.beforeEach(() => {
    expectBillingOn();
  });

  test(
    'owner should see a member marked paid by hand when billing is off',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@billing-off'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ billingOffLocation, manualMember, memberPage }) => {
      await test.step('Given Billing is off at the location', async () => {
        await billingOffLocation.confirmBillingOff();
      });

      await test.step('And the owner is signed in', async () => {
        await memberPage.signInAsOwner();
      });

      const joined = await test.step('When they add a member on a monthly plan', async () => {
        const member = await manualMember.joinMonthlyPlan();
        await memberPage.open(member);
        return member;
      });

      await test.step('And mark this month paid in cash', async () => {
        await memberPage.recordCashPayment(joined.payment);
        await memberPage.reopen(joined);
      });

      await test.step('Then the member is active', async () => {
        await memberPage.expectActive();
      });

      await test.step('And the month shows as paid in cash', async () => {
        await memberPage.expectPayments([paidInCash(joined.payment)]);
      });

      await test.step('And no card is asked for', async () => {
        await memberPage.expectNoCardAskedFor();
      });
    },
  );

  test(
    'member should hold a private-lesson time after booking one',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@billing-off'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ billingOffLocation, privateLesson, bookingsPage, request }) => {
      await test.step('Given Billing is off', async () => {
        await billingOffLocation.confirmBillingOff();
      });

      const member = await test.step('And a coach has offered a private-lesson time', () => privateLesson.offerTime());

      await test.step('When a member books that time', async () => {
        await bookingsPage.openAs(member);
        await bookingsPage.bookPrivateLesson(privateLesson.coachName);
      });

      await test.step('Then the member holds that time', async () => {
        await bookingsPage.expectHoldsPrivateLesson(privateLesson.memberName, privateLesson.shownStart);
      });

      await test.step('And the coach and the member are both told', async () => {
        await expectMailReceived(request, {
          to: privateLesson.coachEmail,
          subject: GYM_PRIVATE_LESSON_MAIL.coachSubject(privateLesson.memberName),
          text: GYM_PRIVATE_LESSON_MAIL.coachText(privateLesson.memberName, privateLesson.mailedStart),
        });
        await expectMailReceived(request, {
          to: privateLesson.memberEmail,
          subject: GYM_PRIVATE_LESSON_MAIL.memberSubject,
          text: GYM_PRIVATE_LESSON_MAIL.memberText(privateLesson.coachName, privateLesson.mailedStart),
        });
      });

      await test.step('And the lesson is marked to pay, with no card asked for', async () => {
        await bookingsPage.expectMarkedToPayWithNoCard(privateLesson.memberName, privateLesson.shownStart);
        await bookingsPage.openMyBilling();
        await bookingsPage.expectNoInvoiceToPay();
      });
    },
  );
});

/**
 * The history's line for a cash payment in the month of `paidOn`: "3 Jan 2026: €47.00 by Cash (Paid)". The month is
 * what the scenario promises, so it is exact. The day is not: the app stores the payment at the start of that day in
 * Dublin and the page shows the UTC date of it, so in summer time the line reads one day early, and a payment dated the
 * 1st reads as the month before. That is an app defect, and this fails on those days.
 */
function paidInCash({ paidOn, shownAmount }: Readonly<{ paidOn: string; shownAmount: string }>): RegExp {
  const month = new Intl.DateTimeFormat('en-IE', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${paidOn}T00:00:00Z`),
  );
  return new RegExp(`^\\d{1,2} ${month}: ${shownAmount.replace('.', '\\.')} by Cash \\(Paid\\)$`);
}
