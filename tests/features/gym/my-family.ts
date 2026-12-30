import type { APIRequestContext } from '@playwright/test';
import { z } from 'zod';
import { expectSchema, type LocalAccount } from '@api/support';
import { requireJson } from './class-sessions';

const MY_FAMILY_PATH = '/api/v1/me/family';

const familySchema = z.array(z.looseObject({ id: z.string().min(1), name: z.string() }));

export type FamilyMember = Readonly<{ memberId: string; memberName: string }>;

/** The members `account` pays for or guards, as that account is told. */
export async function readFamily(api: APIRequestContext, account: LocalAccount): Promise<FamilyMember[]> {
  const response = await api.get(MY_FAMILY_PATH, { headers: { ...account.authHeaders } });
  const family = expectSchema(familySchema, await requireJson(response, `GET ${MY_FAMILY_PATH}`));
  return family.map(member => ({ memberId: member.id, memberName: member.name }));
}
