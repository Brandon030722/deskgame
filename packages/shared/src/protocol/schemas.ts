import { z } from 'zod';

export const RegisterRequestSchema = z.object({
  inviteCode: z.string().trim().min(1, '邀请口令不能为空').max(64),
  username: z
    .string()
    .trim()
    .min(2, '用户名至少 2 个字符')
    .max(24, '用户名最多 24 个字符')
    .regex(/^[a-zA-Z0-9_\u4e00-\u9fa5-]+$/, '用户名仅支持字母、数字、下划线、短横线或中文'),
  nickname: z.string().trim().min(1, '昵称不能为空').max(20, '昵称最多 20 个字符'),
  password: z.string().min(4, '密码至少 4 位').max(64),
  avatar: z.string().trim().min(1).max(120).optional(),
});

export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const QuickPassportRequestSchema = z.object({
  inviteCode: z.string().trim().min(1, '邀请口令不能为空').max(64),
  nickname: z.string().trim().min(1, '昵称不能为空').max(20, '昵称最多 20 个字符'),
  avatar: z.string().trim().min(1).max(120).optional(),
});

export type QuickPassportRequest = z.infer<typeof QuickPassportRequestSchema>;

export const UpdateProfileRequestSchema = z.object({
  nickname: z.string().trim().min(1, '昵称不能为空').max(20, '昵称最多 20 个字符').optional(),
  avatar: z.string().trim().min(1).max(120).optional(),
});

export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const LoginRequestSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const CreateRoomRequestSchema = z.object({
  gameId: z.string().trim().min(1),
  enabledDlcs: z.array(z.string().trim().min(1)).optional().default([]),
  roomPassword: z.string().trim().max(32).optional(),
  options: z.record(z.unknown()).optional().default({}),
});

export type CreateRoomRequest = z.infer<typeof CreateRoomRequestSchema>;

export const UpdateRoomConfigRequestSchema = z.object({
  enabledDlcs: z.array(z.string().trim().min(1)),
  roomPassword: z.string().trim().max(32).optional(),
  options: z.record(z.unknown()).optional(),
});

export type UpdateRoomConfigRequest = z.infer<typeof UpdateRoomConfigRequestSchema>;

export const RoomConfigureSchema = z.object({
  roomId: z.string().trim().min(1),
  enabledDlcs: z.array(z.string().trim().min(1)),
  roomPassword: z.string().trim().max(32).optional(),
  options: z.record(z.unknown()).optional(),
});

export type RoomConfigurePayload = z.infer<typeof RoomConfigureSchema>;

export const RoomJoinSchema = z.object({
  roomCode: z.string().trim().min(4).max(16),
  roomPassword: z.string().trim().max(32).optional(),
  asSpectator: z.boolean().optional().default(false),
});

export type RoomJoinPayload = z.infer<typeof RoomJoinSchema>;

export const RoomLeaveSchema = z.object({
  roomId: z.string().trim().min(1),
});

export const RoomCloseSchema = z.object({
  roomId: z.string().trim().min(1),
  reopen: z.boolean().optional().default(false),
});

export type RoomClosePayload = z.infer<typeof RoomCloseSchema>;

export interface RoomClosedEvent {
  roomId: string;
  roomCode: string;
  gameId: string;
  closedByUserId: string;
  closedByNickname: string;
  reopenedRoomCode?: string;
}

export const RoomReadySchema = z.object({
  roomId: z.string().trim().min(1),
  ready: z.boolean(),
});

export const RoomSeatSchema = z.object({
  roomId: z.string().trim().min(1),
  seatIndex: z.number().int().min(0).max(15),
});

export const RoomBotManageSchema = z.object({
  roomId: z.string().trim().min(1),
});

export const RoomStartSchema = z.object({
  roomId: z.string().trim().min(1),
});

export const RoomCeremonyDoneSchema = z.object({
  roomId: z.string().trim().min(1),
});

export const RoomChatSchema = z.object({
  roomId: z.string().trim().min(1),
  text: z.string().trim().min(1).max(200),
});

export const GameCommandEnvelopeSchema = z.object({
  roomId: z.string().trim().min(1),
  commandId: z.string().trim().min(1).max(64),
  expectedSeq: z.number().int().min(0),
  command: z.unknown(),
});

export type GameCommandEnvelope = z.infer<typeof GameCommandEnvelopeSchema>;

export interface CommandAck {
  ok: boolean;
  commandId: string;
  seq?: number;
  errorCode?: string;
  errorMessage?: string;
  deduplicated?: boolean;
}

export interface RoomActionAck {
  ok: boolean;
  roomId?: string;
  room?: import('../platform/models.js').RoomState;
  reopenedRoomCode?: string;
  errorCode?: string;
  errorMessage?: string;
}
