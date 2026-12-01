import type {
  AvalonAlignment,
  AvalonDlcId,
  AvalonExcaliburPrivateResult,
  AvalonLadyPrivateResult,
  AvalonLadyRecord,
  AvalonPhase,
  AvalonQuestCard,
  AvalonQuestPublicRecord,
  AvalonRoleId,
  AvalonVoteChoice,
  AvalonVoteHistoryEntry,
  AvalonWinReason,
  PendingInteraction,
} from '@deskgame/shared';
import type { BaseGameState } from '../../engine/index.js';

export interface AvalonFullPlayer {
  id: string;
  name: string;
  seatIndex: number;
  role: AvalonRoleId;
  alignment: AvalonAlignment;
}

export interface AvalonFullState extends BaseGameState {
  gameId: 'avalon';
  enabledDlcs: AvalonDlcId[];
  phase: AvalonPhase;
  pendingInteraction: PendingInteraction;
  players: AvalonFullPlayer[];
  rolePool: AvalonRoleId[];
  assassinPlayerId: string;
  currentQuestIndex: number; // 0..4
  voteTrack: number; // 0..5 consecutive rejections
  leaderIndex: number;
  proposedTeamIds: string[];
  excaliburHolderId: string | null;
  pendingVotes: Record<string, AvalonVoteChoice>;
  pendingQuestCards: Record<string, AvalonQuestCard>;
  quests: AvalonQuestPublicRecord[];
  voteHistory: AvalonVoteHistoryEntry[];
  ladyHolderId: string | null;
  pastLadyHolders: string[];
  ladyHistory: AvalonLadyRecord[];
  /** Private inspection records keyed by viewer playerId */
  privateLadyChecks: Record<string, AvalonLadyPrivateResult[]>;
  /** Private Excalibur card peeks keyed by Excalibur holder playerId */
  privateExcaliburPeeks: Record<string, AvalonExcaliburPrivateResult[]>;
  assassinatedPlayerId: string | null;
  winnerAlignment: AvalonAlignment | null;
  winReason: AvalonWinReason | null;
  winnerIds: string[];
}

export function hasAvalonDlc(state: Pick<AvalonFullState, 'enabledDlcs'>, dlc: AvalonDlcId): boolean {
  return state.enabledDlcs.includes(dlc);
}
