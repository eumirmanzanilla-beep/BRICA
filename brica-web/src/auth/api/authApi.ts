import { requestFormUrlEncoded, requestJson, requestVoid, type CsrfToken } from '../../core/http/apiClient';
import type { AccountAccess } from '../../core/navigation/permissions';

export async function fetchCsrfToken(): Promise<CsrfToken> {
  const { data } = await requestJson<CsrfToken>('/auth/csrf', {
    skipUnauthorizedHandler: true,
  });
  return data;
}

export async function loginWithCredentials(username: string, password: string): Promise<AccountAccess> {
  const { data } = await requestFormUrlEncoded<AccountAccess>(
    '/auth/login',
    { username, password },
    { skipUnauthorizedHandler: true },
  );
  return data;
}

export async function fetchCurrentSession(): Promise<AccountAccess> {
  const { data } = await requestJson<AccountAccess>('/auth/session', {
    skipUnauthorizedHandler: true,
  });
  return data;
}

export async function logoutSession(): Promise<void> {
  await requestVoid('/auth/logout', {
    method: 'POST',
    skipUnauthorizedHandler: true,
  });
}
