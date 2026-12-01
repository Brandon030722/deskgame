const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const rawBase = metaEnv?.VITE_SERVER_URL?.trim() ?? '';

export const SERVER_BASE_URL = rawBase.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return SERVER_BASE_URL ? `${SERVER_BASE_URL}${path}` : path;
}
