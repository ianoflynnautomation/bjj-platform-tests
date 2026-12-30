// spec: specs/features/gym.md
// seed: tests/agents/seed.spec.ts
import { squash } from '@squash/annotations';
import { GYM_PROMOTION_MAIL } from '@ui/pages/gym/gym.constants';
import { expectMailReceived } from '@ui/support';
import { gymTestConfig, test } from './fixtures';
import { dublinToday } from './full-class';

test.use(gymTestConfig);

// The member, the coach and the belt system are this test's own, so the promotion and the mail are too.
test.describe('Gym promotion UI acceptance', { tag: ['@gym', '@ui', '@desktop', '@squash'] }, () => {
  test(
    'member should see a new stripe after a coach promotes them',
    {
      tag: ['@acceptance', '@local-sign-in'],
      annotation: squash({ weight: 'medium', status: 'work in progress', nature: 'functional', type: 'regression' }),
    },
    async ({ readinessPage, memberPage, metStripe, request }) => {
      const { promotion } = metStripe;

      await test.step('Given a coach is signed in', async () => {
        await readinessPage.signInAsCoach(metStripe.coachEmail);
      });

      await test.step('And a member is ready for the next stripe', async () => {
        await metStripe.setClassRequirement();
        await metStripe.recordAttendancesSincePromotion();
      });

      const promotedOn = await test.step('When the coach records the promotion', async () => {
        const today = dublinToday();
        await readinessPage.open();
        await readinessPage.recordPromotion(promotion.memberName, promotion.step);
        return today;
      });

      await test.step("Then the member's profile shows the new stripe, today's date and that coach", async () => {
        await memberPage.open(promotion);
        await memberPage.expectShowsPromotion(promotion.historyLine(promotedOn));
        await memberPage.expectHoldsRank(promotion.rankLine);
      });

      await test.step('And the member is told', async () => {
        await expectMailReceived(request, {
          to: promotion.memberEmail,
          subject: GYM_PROMOTION_MAIL.subject,
          text: GYM_PROMOTION_MAIL.text(promotion.step, promotion.systemName),
        });
      });
    },
  );
});
