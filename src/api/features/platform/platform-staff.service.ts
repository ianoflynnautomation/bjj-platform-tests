import type { APIRequestContext } from '@playwright/test';
import { API_BASE_PATH } from '@api/support';

// The staff logins route the platform's staff journeys call. Kept here because a feature never imports another.

/** One staff login as `GET /api/v1/staff/admin/login` lists it (the fields the platform's journeys read). */
export type StaffLoginRow = Readonly<{ id: string; email: string; role: string; state: string }>;

/** `GET /api/v1/staff/admin/login`: every invited or active login (one page of 100), as the owner. */
export async function listStaffLogins(
  request: APIRequestContext,
  headers: Readonly<Record<string, string>>,
): Promise<readonly StaffLoginRow[]> {
  const response = await request.get(`${API_BASE_PATH}/staff/admin/login?page=1&pageSize=100`, { headers });
  if (!response.ok()) throw new Error(`GET staff logins → ${response.status()}\n${await response.text()}`);
  const body = (await response.json()) as { data: StaffLoginRow[] };
  return body.data;
}
