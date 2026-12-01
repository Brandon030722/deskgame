export type RoomStatus = 'WAITING' | 'PLAYING' | 'FINISHED' | 'CLOSED';

export type InteractionKind =
  | 'TURN_ACTION'
  | 'DIRECT_RESPONSE'
  | 'MULTI_VOTE'
  | 'FORCED_CHOICE';

export interface UserProfile {
  id: string;
  username: string;
  nickname: string;
  avatar: string;
  createdAt: string;
}

export interface RoomSeat {
  seatIndex: number;
  userId: string;
  nickname: string;
  avatar: string;
  ready: boolean;
  online: boolean;
  isBot?: boolean;
}

export interface RoomSpectator {
  userId: string;
  nickname: string;
  avatar: string;
  online: boolean;
}

export interface GameDlcMetadata {
  dlcId: string;
  name: string;
  description: string;
  defaultEnabled: boolean;
  mutuallyExclusiveWith?: string[];
  maxPlayersDelta?: number;
}

export interface RoomSummary {
  roomId: string;
  roomCode: string;
  gameId: string;
  gameName: string;
  hostUserId: string;
  hostNickname: string;
  hasPassword: boolean;
  status: RoomStatus;
  enabledDlcs: string[];
  playerCount: number;
  minPlayers: number;
  maxPlayers: number;
  createdAt: string;
}

export interface RoomState {
  roomId: string;
  roomCode: string;
  gameId: string;
  gameName: string;
  hostUserId: string;
  hostNickname: string;
  hasPassword: boolean;
  status: RoomStatus;
  enabledDlcs: string[];
  minPlayers: number;
  maxPlayers: number;
  options: Record<string, unknown>;
  seats: RoomSeat[];
  spectators: RoomSpectator[];
  createdAt: string;
}

export interface PendingInteraction {
  phase: string;
  expectedActors: string[];
  kind: InteractionKind;
  context: Record<string, unknown>;
}

export interface PlayerRankEntry {
  playerId: string;
  nickname: string;
  rank: number;
  score: number;
  breakdown: Record<string, number | string | boolean>;
}

export interface MatchSummary {
  gameId: string;
  winnerIds: string[];
  rankings: PlayerRankEntry[];
  totalTurnsOrDays: number;
  finishedAt?: string;
}

export interface GameCatalogItem {
  gameId: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: number;
  description: string;
  availableDlcs: GameDlcMetadata[];
}

export interface RoomChatMessage {
  id: string;
  roomId: string;
  userId: string;
  nickname: string;
  text: string;
  createdAt: string;
}

export interface OnlinePlayerPresence {
  userId: string;
  nickname: string;
  avatar: string;
  inRoomCode?: string;
}

export interface RadminLanInfo {
  detected: boolean;
  hostIp: string | null;
  lanPeerCount: number;
  peerIps: string[];
  tailscaleIp?: string | null;
  lanIp?: string | null;
}

export interface PlatformPresenceSnapshot {
  onlineCount: number;
  authenticatedCount: number;
  guestVisitorCount: number;
  players: OnlinePlayerPresence[];
  radmin: RadminLanInfo;
  updatedAt: string;
}
