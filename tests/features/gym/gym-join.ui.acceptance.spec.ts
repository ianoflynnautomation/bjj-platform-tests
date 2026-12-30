// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { squash } from '@squash/annotations';
import { GYM_RECEIPT_MAIL } from '@ui/pages/gym/gym.constants';
import { expectMailReceived } from '@ui/support';
import { gymTestConfig, test } from './fixtures';

test.use(gymTestConfig);

// The location, the plan, the discount and the visitor are each test's own. The card is saved on Stripe's test-mode page
// and the charge follows Stripe's own event, so these need event forwarding to the app. The receipt is read in Mailpit.
test.describe('Gym online join UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'member should be charged for the plan they chose when they join online',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@stripe-paid'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ account, onlineJoin, joinPage, cardSetupPage, memberAppPage }) => {
      await test.step('Given Billing is on', async () => {
        await onlineJoin.openLocationWithBilling();
      });

      const plan = await test.step('And a monthly plan with a sign-up fee is open to join', () =>
        onlineJoin.publishMonthlyPlan());

      await test.step('When a visitor joins that plan on the join page and signs the waiver', async () => {
        await memberAppPage.signInAs(account.session);
        await joinPage.openForLocation(plan.locationId);
        await joinPage.join({ planId: plan.planId, name: account.displayName, email: account.email });
      });

      await test.step("And saves a card on the payment provider's page", async () => {
        await cardSetupPage.saveTestCard(account.displayName);
      });

      await test.step('Then they are an active member of that plan', async () => {
        await memberAppPage.open();
        await memberAppPage.openMembership();
        await memberAppPage.expectActiveMembership(plan.planName);
      });

      await test.step('And their billing shows a paid first charge of the plan price plus the sign-up fee', async () => {
        await memberAppPage.expectShowsPaidCharge(plan.planName, plan.firstCharge);
      });
    },
  );

  test(
    'member should see one family charge when joining with two children',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@stripe-paid'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ account, onlineJoin, joinPage, cardSetupPage, memberAppPage, ownerAttendance }) => {
      await test.step('Given Billing is on', async () => {
        await onlineJoin.openLocationWithBilling();
      });

      const plan = await test.step('And a family plan is open to join', () => onlineJoin.publishFamilyPlan());

      await test.step('When a parent who does not train joins with two children', async () => {
        const { planId, children } = plan;
        const parent = { name: account.displayName, email: account.email, trainsSelf: false };
        await memberAppPage.signInAs(account.session);
        await joinPage.openForLocation(plan.locationId);
        await joinPage.join({ ...parent, planId, children });
        await cardSetupPage.saveTestCard(parent.name);
      });

      await test.step('Then both children are members', async () => {
        const names = plan.children.map(child => child.name);
        await ownerAttendance.member.expectActiveMembers(names, await onlineJoin.readFamily());
      });

      await test.step('And the parent sees one charge for the period, with a line for each child', async () => {
        await memberAppPage.expectShowsOnePaidCharge(plan.planName, plan.lines, plan.total);
      });
    },
  );

  test(
    'member should see the discount on the charge when they join with one',
    {
      tag: ['@acceptance', '@local-sign-in', '@gym-extras-on', '@stripe-paid'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ account, onlineJoin, joinPage, cardSetupPage, memberAppPage, request }) => {
      await test.step('Given Billing is on', async () => {
        await onlineJoin.openLocationWithBilling();
      });

      const offer = await test.step('And the owner has a discount of a fixed amount with a code', () =>
        onlineJoin.publishPlanWithDiscount());

      await test.step('When a member joins a plan and types that code', async () => {
        const { planId, discountCode } = offer;
        await memberAppPage.signInAs(account.session);
        await joinPage.openForLocation(offer.locationId);
        await joinPage.join({ planId, discountCode, name: account.displayName, email: account.email });
        await cardSetupPage.saveTestCard(account.displayName);
      });

      await test.step('Then the charge is the plan price minus the discount', async () => {
        await memberAppPage.expectShowsPaidCharge(offer.planName, offer.discountedCharge);
      });

      await test.step('And the receipt names the discount', async () => {
        await expectMailReceived(request, {
          to: account.email,
          subject: GYM_RECEIPT_MAIL.subject,
          text: offer.discountName,
        });
      });
    },
  );
});
