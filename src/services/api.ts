/**
 * Lightweight REST API client matching the PHP 8.2 /api/v1/* endpoints.
 * Ready to swap into SngContext when running against the live Hostinger PHP + MySQL backend.
 */

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  server_time_ms?: number;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { deviceId?: string } = {}
): Promise<ApiEnvelope<T>> {
  const { deviceId, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has('Content-Type') && rest.body) {
    mergedHeaders.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    mergedHeaders.set('Authorization', `Bearer ${accessToken}`);
  }
  if (deviceId) {
    mergedHeaders.set('X-Device-Id', deviceId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: 'include',
  });

  const payload = (await res.json()) as ApiEnvelope<T>;
  if (!res.ok) {
    return { ok: false, error: payload.error || `HTTP ${res.status}`, code: payload.code };
  }
  return payload;
}

export const sngApi = {
  health: () => apiRequest<{ service: string; version: string; php: string }>('/health'),
  merchantLogin: (phone: string, pin: string) =>
    apiRequest<{ access_token: string; expires_in: number }>('/auth/merchant/login', {
      method: 'POST',
      body: JSON.stringify({ phone, pin }),
    }),
  hqLogin: (email: string, password: string, totp_code: string) =>
    apiRequest<{ access_token: string; expires_in: number }>('/auth/hq/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, totp_code }),
    }),
  bootstrap: () => apiRequest<Record<string, unknown>>('/config/bootstrap'),
  syncPush: (tables: Record<string, unknown[]>, deviceId: string) =>
    apiRequest<{ upserted: number; cursor_ms: number }>('/sync/push', {
      method: 'POST',
      deviceId,
      body: JSON.stringify({ tables }),
    }),
  syncPull: (sinceMs: number, limit = 200) =>
    apiRequest<{ tables: Record<string, unknown[]>; next_since_ms: number }>(
      `/sync/pull?since=${sinceMs}&limit=${limit}`
    ),
  syncPulse: (sinceMs: number) =>
    apiRequest<{ has_updates: boolean }>(`/sync/pulse?since=${sinceMs}`),
  dashboard: () => apiRequest<Record<string, unknown>>('/merchant/dashboard'),
  createBill: (bill: Record<string, unknown>) =>
    apiRequest<{ bill_id: string; bill_number: string }>('/merchant/bills', {
      method: 'POST',
      body: JSON.stringify(bill),
    }),
  hqOverview: () => apiRequest<Record<string, unknown>>('/hq/overview'),
  hqShops: () => apiRequest<{ shops: unknown[] }>('/hq/shops'),
  hqAudit: () => apiRequest<{ logs: unknown[] }>('/hq/audit'),
};
