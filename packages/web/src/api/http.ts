import type {
  GameCatalogItem,
  MatchSummary,
  PlatformPresenceSnapshot,
  QuickPassportRequest,
  RoomState,
  RoomSummary,
  UpdateProfileRequest,
  UserProfile,
} from '@deskgame/shared';
import { useAuthStore } from '../stores/useAuthStore';
import { apiUrl } from './endpoint';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = useAuthStore.getState().token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(apiUrl(url), { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    errorCode?: string;
    errorMessage?: string;
  } & T;

  if (!res.ok || data.ok === false) {
    if (res.status === 401 && auth) {
      useAuthStore.getState().clearSession();
    }
    throw new ApiError(
      res.status,
      data.errorCode ?? 'HTTP_ERROR',
      data.errorMessage ?? `请求失败 (${res.status})`,
    );
  }
  return data;
}

export async function apiQuickPassport(
  payload: QuickPassportRequest,
): Promise<{ token: string; user: UserProfile }> {
  return requestJson('/api/auth/passport', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiUpdateProfile(
  payload: UpdateProfileRequest,
): Promise<{ token: string; user: UserProfile }> {
  return requestJson('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function apiFetchMe(): Promise<{ user: UserProfile }> {
  return requestJson('/api/auth/me', { method: 'GET' });
}

export async function apiFetchGames(): Promise<{ games: GameCatalogItem[] }> {
  return requestJson('/api/games', { method: 'GET' }, false);
}

export async function apiFetchPresence(
  visitorId?: string,
  refresh = false,
): Promise<{ presence: PlatformPresenceSnapshot }> {
  const params = new URLSearchParams();
  if (visitorId) params.set('visitorId', visitorId);
  if (refresh) params.set('refresh', '1');
  const qs = params.toString();
  return requestJson(`/api/presence${qs ? `?${qs}` : ''}`, { method: 'GET' }, true);
}

export async function apiFetchOpenRooms(): Promise<{ rooms: RoomSummary[] }> {
  return requestJson('/api/rooms', { method: 'GET' });
}

export async function apiCreateRoom(payload: {
  gameId: string;
  enabledDlcs?: string[];
  roomPassword?: string;
}): Promise<{ room: RoomState }> {
  return requestJson('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiFetchRoomByCode(roomCode: string): Promise<{ room: RoomState }> {
  return requestJson(`/api/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}`, {
    method: 'GET',
  });
}

export async function apiFetchMatches(): Promise<{
  matches: Array<{ id: string; roomId: string; summary: MatchSummary }>;
}> {
  return requestJson('/api/matches', { method: 'GET' });
}

export async function apiFetchMatchResult(roomId: string): Promise<{ summary: MatchSummary }> {
  return requestJson(`/api/matches/${encodeURIComponent(roomId)}`, { method: 'GET' });
}
