import { faker } from '@faker-js/faker';
import type { PlaywrightWorkerArgs } from '@playwright/test';
import { newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { createCoach, removeCoach } from './same-rank';

const TOKEN_LENGTH = 12;

export type CoachLogin = Readonly<{
  email: string;
  remove: () => Promise<void>;
}>;

type PlaywrightApi = PlaywrightWorkerArgs['playwright'];

/** A new coach login at one location. Not a seeded login. Removed with `remove`. */
export async function createCoachLogin(playwright: PlaywrightApi, locationId: string): Promise<CoachLogin> {
  const staff = await newLocalApiContext(playwright);
  try {
    const organiser = await signInLocalOrganiser(staff);
    const api = { staff, staffHeaders: organiser.authHeaders };
    const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
    const email = `pw-coach-${token}@example.test`;
    const coach = await createCoach(api, { coachEmail: email, coachName: `PW coach ${token}` }, locationId);
    return {
      email,
      remove: async () => {
        try {
          await removeCoach(api, coach.id);
        } finally {
          await staff.dispose();
        }
      },
    };
  } catch (error) {
    await staff.dispose();
    throw error;
  }
}
