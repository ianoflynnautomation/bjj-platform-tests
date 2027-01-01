// spec: specs/features/competitions.md
// seed: tests/agents/seed.spec.ts
import { test, expect, competitionsTestConfig } from './fixtures';
import { OWN_COMPETITION_ENTRANT } from './own-competition';
import { checkoutSessionIdOf, featureSwitchedOnGiven } from '@api/support';
import { squash } from '@squash/annotations';

// Paid sign-ups on a competition the test created. Stripe's page is never driven (spec, "Paying in a test").
test.use(competitionsTestConfig);
test.use({ accountProfile: OWN_COMPETITION_ENTRANT });

test.describe(
  'BJJ Éire competition paid sign-up UI acceptance',
  { tag: ['@competitions', '@competitions-on', '@ui', '@desktop', '@squash'] },
  () => {
    const givenSwitchedOn = featureSwitchedOnGiven('Competitions');

    test(
      'competitor should be signed up and listed after paying for a division',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({
        competitor,
        competitorSignInPage,
        ownCompetition,
        competitionPage,
        signUpPage,
        signUpCompletePage,
        mySignUpsPage,
        signUps,
      }) => {
        const [division] = ownCompetition.divisions;

        await test.step('Given a signed-in competitor with their details saved (setup)', async () => {
          givenSwitchedOn();
          await competitorSignInPage.startSignedIn(competitor.session);
        });

        await test.step('When the competitor signs up for a division of the open competition', async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.chooseSignUp();
          const leftForStripe = signUps.nextStripeAddress();
          await signUpPage.signUpFor(division.label);
          await leftForStripe;
        });

        const signUp = signUps.lastStarted();

        await test.step('And Stripe confirms the payment', async () => {
          await signUps.pay(signUp);
        });

        await test.step('And the competitor returns from payment', async () => {
          await signUpCompletePage.returnPaid(await signUps.returnAddress(signUp, 'paid'));
        });

        await test.step('Then the page says the sign-up is confirmed, with a way back to that competition', async () => {
          await signUpCompletePage.expectConfirmedFor(ownCompetition.slug);
        });

        await test.step("And the competitor's name is in that division's public competitor list", async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.expectCompetitors(`${division.label} (1 competitor)`, [
            { name: `${competitor.displayName} Tester`, team: 'No academy' },
          ]);
        });

        await test.step(`And "My sign-ups" lists it as confirmed, with the division's fee`, async () => {
          await mySignUpsPage.goTo();
          await mySignUpsPage.expectConfirmed({
            competition: ownCompetition.name,
            division: division.label,
            fee: ownCompetition.fee,
          });
        });
      },
    );

    test(
      'competitor should be charged nothing and able to try again after leaving the payment page',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitor, competitorSignInPage, ownCompetition, competitionPage, signUpPage, signUps }) => {
        await test.step('Given a signed-in competitor with their details saved (setup)', async () => {
          givenSwitchedOn();
          await competitorSignInPage.startSignedIn(competitor.session);
        });

        await test.step('When the competitor signs up for a division of the open competition', async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.chooseSignUp();
          const leftForStripe = signUps.nextStripeAddress();
          await signUpPage.signUpFor(ownCompetition.divisions[0].label);
          await leftForStripe;
        });

        const signUp = signUps.lastStarted();

        await test.step('And the competitor leaves the payment page without paying', async () => {
          await signUpPage.returnUnpaid(await signUps.returnAddress(signUp, 'left'));
        });

        await test.step('Then the page says the payment was not completed and nothing was charged', async () => {
          await signUpPage.expectToldNothingWasCharged();
        });

        await test.step('And it offers to return to payment', async () => {
          await signUpPage.expectReturnToPaymentOffered();
        });

        await test.step('And returning to payment leads to the same payment page', async () => {
          const leftForStripe = signUps.nextStripeAddress();
          await signUpPage.chooseReturnToPayment();
          expect(checkoutSessionIdOf(await leftForStripe)).toBe(signUp.sessionId);
        });
      },
    );

    test(
      'competitor should see each sign-up with its competition, division, amount and status',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitor, competitorSignInPage, ownCompetition, mySignUpsPage, signUps }) => {
        const [unpaid, paid] = ownCompetition.divisions;
        const facts = { competition: ownCompetition.name, fee: ownCompetition.fee };

        await test.step('Given a competitor holding an unpaid sign-up in one division of the open competition (setup)', async () => {
          givenSwitchedOn();
          await competitorSignInPage.startSignedIn(competitor.session);
          await signUps.start(unpaid);
        });

        await test.step('And a paid sign-up in another division (setup)', async () => {
          await signUps.startPaid(paid);
        });

        await test.step('When the competitor opens "My sign-ups"', async () => {
          await mySignUpsPage.goTo();
        });

        await test.step('Then the unpaid one shows its competition, division, fee and "Awaiting payment", with "Pay now"', async () => {
          await mySignUpsPage.expectAwaitingPayment({ ...facts, division: unpaid.label });
        });

        await test.step('And the paid one shows its competition, division, fee and "Confirmed", with no "Pay now"', async () => {
          await mySignUpsPage.expectConfirmed({ ...facts, division: paid.label });
        });
      },
    );

    test(
      'competitor should be refunded in full and leave the competitor list when cancelling before registration closes',
      {
        tag: ['@acceptance', '@local-sign-in', '@stripe-paid'],
        annotation: squash({ weight: 'high', status: 'work in progress', nature: 'functional', type: 'regression' }),
      },
      async ({ competitor, competitorSignInPage, ownCompetition, competitionPage, mySignUpsPage, signUps }) => {
        const [division] = ownCompetition.divisions;

        const { payment } =
          await test.step('Given a competitor with a paid sign-up in a division of the open competition (setup)', async () => {
            givenSwitchedOn();
            await competitorSignInPage.startSignedIn(competitor.session);
            const paid = await signUps.startPaid(division);
            // Listed first, so the empty list at the end means they left it.
            await competitionPage.goTo(ownCompetition.slug);
            await competitionPage.expectCompetitors(`${division.label} (1 competitor)`, [
              { name: `${competitor.displayName} Tester`, team: 'No academy' },
            ]);
            return paid;
          });

        await test.step('When the competitor cancels it', async () => {
          await mySignUpsPage.goTo();
          await mySignUpsPage.chooseCancel(division.label);
        });

        await test.step('Then the competitor is told the full fee will be refunded before they confirm', async () => {
          await mySignUpsPage.expectFullRefundPromised(division.label, ownCompetition.fee);
        });

        await test.step('And after confirming, the sign-up shows as cancelled with the refund on its way', async () => {
          await mySignUpsPage.confirmCancel(division.label);
          await mySignUpsPage.expectCancelledWithRefund(division.label, ownCompetition.fee);
        });

        await test.step('And Stripe holds a refund of the full fee for that payment', async () => {
          const refunds = await signUps.refundsAtStripe(payment);
          expect(refunds.map(({ amount }) => amount)).toEqual([ownCompetition.feeCents]);
        });

        await test.step("And the competitor's name is no longer in the division's public competitor list", async () => {
          await competitionPage.goTo(ownCompetition.slug);
          await competitionPage.expectNoCompetitors();
        });
      },
    );
  },
);
