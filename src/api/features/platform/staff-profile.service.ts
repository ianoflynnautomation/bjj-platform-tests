import type { APIRequestContext, APIResponse } from '@playwright/test';
import { API_BASE_PATH } from '@api/support';

/** `GET /staff/me` with any bearer token, unchecked: the signed-in staff member's own profile. */
export function requestStaffProfile(request: APIRequestContext, token: string): Promise<APIResponse> {
  return request.get(`${API_BASE_PATH}/staff/me`, { headers: { authorization: `Bearer ${token}` } });
}
