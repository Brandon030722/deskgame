import type { PendingInteraction } from '../../platform/models.js';
import type { AvalonDlcId } from './dlcs.js';
import type { AvalonAlignment, AvalonRoleId } from './roles.js';
import type { AvalonQuestCard, AvalonVoteChoice } from './schemas.js';

export type AvalonPhase =
  | 'TEAM_PROPOSAL'
  | 'TEAM_VOTE'
  | 'QUEST_EXECUTION'
  | 'EXCALIBUR_CHOICE'
  | 'LADY_OF_THE_LAKE'
  | 'ASSASSINATE_MERLIN'
  | 'FINISHED';

export type AvalonWinReason =
  | 'THREE_QUESTS_SUCCEEDED'
  | 'MERLIN_ASSASSINATED'
  | 'THREE_QUESTS_FAILED'
  | 'FIVE_REJECTIONS';

export interface AvalonVisionEntry {
  playerId: string;
  playerName: string;
  seatIndex: number;
  tag: 'EVIL_ALLY' | 'MYSTIC_PAIR';
  label: string;
}

export interface AvalonQuestPublicRecord {
  questNumber: number; // 1..5
  requiredTeamSize: number;
  requiresTwoFails: boolean;
  status: 'PENDING' | 'ACTIVE' | 'SUCCEEDED' | 'FAILED';
  /** Shuffled quest cards revealed after resolution; empty until resolved */
  revealedCards: AvalonQuestCard[];
  successCount: number;
  failCount: number;
  leaderId: string | null;
  teamIds: string[];
  excaliburHolderId: string | null;
  excaliburUsedOn: string | null;
}

export interface AvalonVoteHistoryEntry {
  questNumber: number;
  attempt: number; // 1..5
  leaderId: string;
  teamIds: string[];
  excaliburHolderId: string | null;
  votes: Record<string, AvalonVoteChoice>;
  approved: boolean;
  approveCount: number;
  rejectCount: number;
}

export interface AvalonLadyRecord {
  questNumber: number;
  fromPlayerId: string;
  targetPlayerId: string;
}

export interface AvalonLadyPrivateResult {
  questNumber: number;
  targetPlayerId: string;
  targetName: string;
  alignment: AvalonAlignment;
}

export interface AvalonExcaliburPrivateResult {
  questNumber: number;
  targetPlayerId: string;
  targetName: string;
  originalCard: AvalonQuestCard;
  flippedToCard: AvalonQuestCard;
}

export interface AvalonPlayerPublicSeat {
  playerId: string;
  name: string;
  seatIndex: number;
  isLeader: boolean;
  onProposedTeam: boolean;
  hasExcalibur: boolean;
  hasLadyOfLake: boolean;
  hadLadyOfLake: boolean;
  hasVotedTeam: boolean;
  hasSubmittedQuest: boolean;
  /** Revealed only when phase === 'ASSASSINATE_MERLIN' (assassin only) or 'FINISHED' */
  isDesignatedAssassin: boolean;
  /** Revealed only when phase === 'FINISHED' */
  revealedRole: AvalonRoleId | null;
  revealedAlignment: AvalonAlignment | null;
}

export interface AvalonAvailableActions {
  canProposeTeam: boolean;
  requiredTeamSize: number;
  requiresExcaliburAssignment: boolean;
  canVoteTeam: boolean;
  canSubmitQuestCard: boolean;
  allowedQuestCards: AvalonQuestCard[];
  canUseExcalibur: boolean;
  excaliburTargetIds: string[];
  canUseLadyOfLake: boolean;
  ladyTargetIds: string[];
  canAssassinate: boolean;
  assassinateTargetIds: string[];
}

export interface AvalonPlayerView {
  gameId: 'avalon';
  seq: number;
  enabledDlcs: AvalonDlcId[];
  phase: AvalonPhase;
  myPlayerId: string | null;
  myRole: AvalonRoleId | null;
  myAlignment: AvalonAlignment | null;
  myIsDesignatedAssassin: boolean;
  myVision: AvalonVisionEntry[];
  myLadyChecks: AvalonLadyPrivateResult[];
  myExcaliburPeeks: AvalonExcaliburPrivateResult[];
  rolePool: AvalonRoleId[];
  currentQuestIndex: number; // 0..4
  voteTrack: number; // 0..5 consecutive rejections
  leaderId: string;
  proposedTeamIds: string[];
  excaliburHolderId: string | null;
  ladyHolderId: string | null;
  pastLadyHolders: string[];
  assassinatedPlayerId: string | null;
  winnerAlignment: AvalonAlignment | null;
  winReason: AvalonWinReason | null;
  winnerIds: string[];
  players: AvalonPlayerPublicSeat[];
  quests: AvalonQuestPublicRecord[];
  voteHistory: AvalonVoteHistoryEntry[];
  ladyHistory: AvalonLadyRecord[];
  pendingInteraction: PendingInteraction;
  availableActions: AvalonAvailableActions | null;
}

export type AvalonDomainEvent =
  | { type: 'GAME_STARTED'; playerCount: number; rolePool: AvalonRoleId[]; leaderId: string }
  | {
      type: 'TEAM_PROPOSED';
      questNumber: number;
      attempt: number;
      leaderId: string;
      teamIds: string[];
      excaliburHolderId: string | null;
    }
  | { type: 'TEAM_VOTE_CAST'; playerId: string; votedCount: number; totalCount: number }
  | {
      type: 'TEAM_VOTE_RESOLVED';
      questNumber: number;
      attempt: number;
      approved: boolean;
      approveCount: number;
      rejectCount: number;
      voteTrack: number;
    }
  | { type: 'QUEST_CARD_SUBMITTED'; questNumber: number; submittedCount: number; totalCount: number }
  | { type: 'EXCALIBUR_RESOLVED'; questNumber: number; holderId: string; swapped: boolean; targetPlayerId: string | null }
  | {
      type: 'QUEST_RESOLVED';
      questNumber: number;
      succeeded: boolean;
      successCount: number;
      failCount: number;
      revealedCards: AvalonQuestCard[];
    }
  | { type: 'LADY_INSPECTED'; questNumber: number; fromPlayerId: string; targetPlayerId: string }
  | {
      type: 'ASSASSINATION_RESOLVED';
      assassinId: string;
      targetPlayerId: string;
      hitMerlin: boolean;
    }
  | {
      type: 'GAME_FINISHED';
      winnerAlignment: AvalonAlignment;
      winReason: AvalonWinReason;
      winnerIds: string[];
    };
