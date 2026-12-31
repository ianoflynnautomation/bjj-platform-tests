// spec: specs/features/insights.md
// seed: tests/agents/seed.spec.ts
import { featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';
import { DASHBOARD_FIGURES } from '@ui/pages/insights/insights.constants';
import { test } from './fixtures';

const { classes, checkIns, activeMembers, newMembers, trials, revenue, failedPayments } = DASHBOARD_FIGURES;

const annotation = squash({
  weight: 'medium',
  status: 'work in progress',
  nature: 'functional',
  type: 'regression',
});

// Staff who work only at the test's own location see that location alone, so their figures are exact. The owner sees every
// location, where other tests add members too, so the owner's figures are checked by the records behind them.
test.describe('Insights dashboard UI acceptance', { tag: ['@insights', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'owner should see where the gym stands today',
    { tag: ['@acceptance', '@local-sign-in'], annotation },
    async ({ dashboardPage, gym }) => {
      const member = await gym.addActiveMember();
      const trialMember = await gym.addTrialMember();
      const gymClass = await gym.addClassToday();
      await gym.checkIn(member, gymClass);
      const names = [member.name, trialMember.name];

      await test.step('Given the owner is signed in', async () => {
        await dashboardPage.signIn();
      });

      await test.step('When they open the dashboard', async () => {
        await dashboardPage.open();
      });

      await test.step("Then today's classes are listed with who is booked or checked in", async () => {
        await dashboardPage.expectClassCheckIns(gymClass.name, 1);
      });

      await test.step('And the active-member count matches the members created for this gym', async () => {
        await dashboardPage.expectRecordsInclude(activeMembers, names);
        await dashboardPage.expectListMatchesFigure(activeMembers);
      });

      await test.step('And new members and trials this week are shown', async () => {
        await dashboardPage.expectRecordsInclude(newMembers, names);
        await dashboardPage.expectRecordsInclude(trials, [trialMember.name]);
      });
    },
  );

  test(
    'front desk should see a check-in on the dashboard as soon as it is recorded',
    { tag: ['@acceptance', '@local-sign-in'], annotation },
    async ({ dashboardPage, gym }) => {
      const member = await gym.addActiveMember();
      const frontDesk = await gym.addStaff('FRONT_DESK');

      const gymClass = await test.step('Given Attendance is on and a class runs today', () => gym.addClassToday());

      const before = await test.step('And the front desk has the dashboard open', async () => {
        await dashboardPage.signIn(frontDesk);
        await dashboardPage.open();
        return dashboardPage.readCheckIns(gymClass.name);
      });

      await test.step("When a member is marked on that class's roll", async () => {
        await gym.checkIn(member, gymClass);
      });

      await test.step('And the front desk reloads the dashboard', async () => {
        await dashboardPage.open();
      });

      await test.step('Then "Check-ins today" has grown by one', async () => {
        await dashboardPage.expectFigure(checkIns, before.today + 1);
      });

      await test.step(`And that class's "Checked in" count has grown by one`, async () => {
        await dashboardPage.expectClassCheckIns(gymClass.name, before.inClass + 1);
      });

      await test.step(`And today's bar in "Check-ins, last 7 days" has grown by one`, async () => {
        await dashboardPage.expectTrendToday(before.inTrend + 1);
      });

      await test.step('And opening "Check-ins today" lists the member', async () => {
        await dashboardPage.expectRecordsInclude(checkIns, [member.name]);
      });
    },
  );

  test(
    'owner should see the people behind a dashboard figure',
    { tag: ['@acceptance', '@local-sign-in'], annotation },
    async ({ dashboardPage, gym }) => {
      const first = await gym.addActiveMember();
      const second = await gym.addActiveMember();

      await test.step('Given the dashboard shows an active-member count', async () => {
        await dashboardPage.signIn();
        await dashboardPage.open();
        await dashboardPage.expectFigureShown(activeMembers);
      });

      await test.step('When the owner opens that figure', async () => {
        await dashboardPage.openRecords(activeMembers);
      });

      await test.step('Then the listed members are the ones in that count', async () => {
        await dashboardPage.expectListed(activeMembers, [first.name, second.name]);
      });

      await test.step('And the list count equals the figure', async () => {
        await dashboardPage.expectListMatchesFigure(activeMembers);
      });
    },
  );

  test(
    'manager should see only their own locations on the dashboard',
    { tag: ['@acceptance', '@local-sign-in'], annotation },
    async ({ dashboardPage, gym, otherGym }) => {
      const member = await gym.addActiveMember();
      const trialMember = await gym.addTrialMember();
      const gymClass = await gym.addClassToday();

      const manager = await test.step('Given a manager scoped to one location', () => gym.addStaff('MANAGER'));

      await test.step('And another location has its own members', async () => {
        await otherGym.addActiveMember();
        await otherGym.addTrialMember();
        await otherGym.addClassToday();
      });

      await test.step('When they open the dashboard', async () => {
        await dashboardPage.signIn(manager);
        await dashboardPage.open();
      });

      await test.step('Then the figures cover only their location', async () => {
        const names = [member.name, trialMember.name];
        await dashboardPage.expectOnlyRecords(activeMembers, names);
        await dashboardPage.expectOnlyRecords(newMembers, names);
        await dashboardPage.expectOnlyRecords(trials, [trialMember.name]);
        await dashboardPage.expectOnlyRecords(classes, [gymClass.name]);
      });
    },
  );

  test.describe('money', () => {
    const expectBillingOn = featureSwitchedOnGiven('Billing', 'PointOfSale');

    test(
      'coach should see no money on the dashboard',
      { tag: ['@acceptance', '@local-sign-in', '@gym-extras-on'], annotation },
      async ({ dashboardPage, gym }) => {
        const coach = await gym.addStaff('COACH');

        await test.step('Given Billing is on and there is revenue to report', async () => {
          expectBillingOn();
          await gym.takeRevenue();
        });

        await test.step('When a coach opens the dashboard', async () => {
          await dashboardPage.signIn(coach);
          await dashboardPage.open();
        });

        await test.step('Then no revenue or failed-payment figure is shown', async () => {
          await dashboardPage.expectNoFigure(revenue);
          await dashboardPage.expectNoFigure(failedPayments);
        });
      },
    );
  });
});
