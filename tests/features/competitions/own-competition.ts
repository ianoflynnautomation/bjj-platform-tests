import { faker } from '@faker-js/faker';
import {
  cancelCompetition,
  closeRegistration,
  createCompetition,
  publishCompetition,
  type NewDivision,
} from '@api/features/competitions/competition-admin.service';
import { competitionSchema } from '@api/features/competitions/competition.schemas';
import { getCompetitionBySlug } from '@api/features/competitions/competition.service';
import { newLocalApiContext, signInLocalOrganiser } from '@api/support';
import { SEEDED_HOME_LOCATION } from './seeded';

type PlaywrightApi = Parameters<typeof newLocalApiContext>[0];

const TOKEN_LENGTH = 10;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const WHITE_BELT_ADULT_MAN = { gender: 'MALE', ageCategory: 'ADULT', belt: 'WHITE' } as const;

/** Three divisions one adult male white belt may enter, with the name the site prints for each. */
const DIVISIONS = [
  {
    division: { discipline: 'GI', ...WHITE_BELT_ADULT_MAN, weightClass: '-76 kg' },
    label: 'Gi · Male · Adult · White · -76 kg',
  },
  {
    division: { discipline: 'NO_GI', ...WHITE_BELT_ADULT_MAN, weightClass: '-76 kg' },
    label: 'No-Gi · Male · Adult · White · -76 kg',
  },
  {
    division: { discipline: 'GI', ...WHITE_BELT_ADULT_MAN, weightClass: '-82.3 kg' },
    label: 'Gi · Male · Adult · White · -82.3 kg',
  },
] as const satisfies readonly { division: NewDivision; label: string }[];

/** A competitor who may enter every division of `OwnCompetition`. */
export const OWN_COMPETITION_ENTRANT = { gender: 'MALE', belt: 'WHITE', dateOfBirth: '1990-01-01' } as const;

export type OwnDivision = Readonly<{ id: string; label: string }>;

/** A published competition the test made, open for sign-up. */
export type OwnCompetition = Readonly<{
  id: string;
  slug: string;
  name: string;
  feeCents: number;
  /** The fee as the site prints it. */
  fee: string;
  divisions: readonly [OwnDivision, OwnDivision, OwnDivision];
  /** The organiser closes registration, as of a minute ago so that no clock difference matters. */
  closeRegistration: () => Promise<void>;
}>;

/** How a test's competition may differ: its places (no limit unless set) and its seeded location (BJJ Éire unless set). */
export type OwnCompetitionOptions = Readonly<{ places?: number | undefined; locationId?: string | undefined }>;

/** A unique name and address for a competition a test creates. */
export function newCompetitionIdentity(prefix = 'PW'): Readonly<{ name: string; slug: string }> {
  const token = faker.string.alphanumeric({ length: TOKEN_LENGTH, casing: 'lower' });
  return { name: `${prefix} ${token}`, slug: `pw-${token}` };
}

/**
 * The `ownCompetition` fixture body: creates and publishes a competition that is open for sign-up, and cancels it
 * afterwards (there is no delete). Cancelling also ends its unpaid sign-ups and refunds its paid ones. A paid sign-up on
 * the seeded `acceptance-open` would break the scenarios that read its competitor lists as empty.
 *
 * It is on the seeded competitions' day and named `PW …`, so it sorts after them in the public and the organiser's lists.
 */
export async function withOwnCompetition(
  playwright: PlaywrightApi,
  use: (competition: OwnCompetition) => Promise<void>,
  { places, locationId = SEEDED_HOME_LOCATION.id }: OwnCompetitionOptions = {},
): Promise<void> {
  const api = await newLocalApiContext(playwright);
  try {
    const { authHeaders } = await signInLocalOrganiser(api);
    const { name, slug } = newCompetitionIdentity();
    const feeCents = 2500;
    const created = await createCompetition(api, authHeaders, {
      slug,
      name,
      locationId,
      description: `Created by an acceptance test (${slug}).`,
      date: '2035-06-02',
      venue: { venue: 'PW Hall', address: '1 Main Street, Dublin' },
      entryFeeCents: feeCents,
      registrationOpensAt: new Date(Date.now() - DAY_MS).toISOString(),
      registrationClosesAt: new Date(Date.now() + DAY_MS).toISOString(),
      ...(places === undefined ? {} : { competitorLimit: places }),
      divisions: DIVISIONS.map(({ division }) => division),
    });
    try {
      await publishCompetition(api, authHeaders, created.id);
      const { divisions } = await getCompetitionBySlug(api, competitionSchema, slug);
      const own = (index: 0 | 1 | 2): OwnDivision => {
        const { division: wanted, label } = DIVISIONS[index];
        const found = divisions.find(
          ({ discipline, weightClass }) => discipline === wanted.discipline && weightClass === wanted.weightClass,
        );
        if (!found) throw new Error(`The test's competition has no division "${label}".`);
        return { id: found.id, label };
      };
      await use({
        id: created.id,
        slug,
        name,
        feeCents,
        fee: created.currency === 'USD' ? 'US$25.00' : '€25.00',
        divisions: [own(0), own(1), own(2)],
        closeRegistration: () => closeRegistration(api, authHeaders, created.id, new Date(Date.now() - MINUTE_MS)),
      });
    } finally {
      await cancelCompetition(api, authHeaders, created.id);
    }
  } finally {
    await api.dispose();
  }
}
