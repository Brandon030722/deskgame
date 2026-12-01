import path from 'node:path';

export interface AppConfig {
  port: number;
  host: string;
  sqlitePath: string;
  jwtSecret: string;
  serverInviteCode: string;
  maxActiveRooms: number;
  rateLimitMax: number;
  corsOrigin: string | boolean;
  loggerLevel: string;
  botInitialDelayMs: number;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const loggerLevel = overrides.loggerLevel ?? process.env.LOG_LEVEL ?? 'info';
  return {
    port: overrides.port ?? Number(process.env.PORT ?? 3001),
    host: overrides.host ?? process.env.HOST ?? '0.0.0.0',
    sqlitePath:
      overrides.sqlitePath ??
      process.env.SQLITE_PATH ??
      path.resolve(process.cwd(), 'data/deskgame.sqlite'),
    jwtSecret:
      overrides.jwtSecret ?? process.env.JWT_SECRET ?? 'deskgame-dev-secret-please-change',
    serverInviteCode:
      overrides.serverInviteCode ?? process.env.SERVER_INVITE_CODE ?? 'deskgame2026',
    maxActiveRooms: overrides.maxActiveRooms ?? Number(process.env.MAX_ACTIVE_ROOMS ?? 50),
    rateLimitMax: overrides.rateLimitMax ?? Number(process.env.RATE_LIMIT_MAX ?? 120),
    corsOrigin: overrides.corsOrigin ?? (process.env.CORS_ORIGIN || true),
    loggerLevel,
    botInitialDelayMs:
      overrides.botInitialDelayMs ??
      (loggerLevel === 'silent' ? 280 : Number(process.env.BOT_INITIAL_DELAY_MS ?? 4200)),
  };
}
