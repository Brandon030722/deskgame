import type { GameCatalogItem, MatchSummary, PendingInteraction } from '@deskgame/shared';
import type { ZodType } from 'zod';

export interface SeededRNG {
  nextFloat(): number;
  nextInt(min: number, max: number): number;
  shuffle<T>(items: readonly T[]): T[];
  getSeed(): number;
  getCursor(): number;
}

export interface ValidationResult {
  valid: boolean;
  errorCode?: string;
  errorMessage?: string;
}

export interface ApplyResult<TFullState, TDomainEvent> {
  nextState: TFullState;
  events: TDomainEvent[];
}

export interface GameMetadata extends GameCatalogItem {}

export interface BaseGameState {
  seq: number;
  rngSeed: number;
  rngCursor: number;
  phase: string;
  pendingInteraction: PendingInteraction;
}

export interface GamePlayerSetup {
  id: string;
  name: string;
  seatIndex: number;
}

export interface IGameModule<
  TFullState extends BaseGameState = BaseGameState,
  TCommand = unknown,
  TPlayerView = unknown,
  TDomainEvent = unknown,
  TSetupOptions = Record<string, unknown>,
> {
  readonly metadata: GameMetadata;
  readonly commandSchema: ZodType<TCommand>;

  setupGame(
    players: GamePlayerSetup[],
    options: TSetupOptions,
    rng: SeededRNG,
  ): TFullState;

  resolvePlayerBounds?(enabledDlcs: readonly string[]): {
    minPlayers: number;
    maxPlayers: number;
  };

  validateDlcSelection?(enabledDlcs: readonly string[]): ValidationResult;

  validateCommand(
    state: Readonly<TFullState>,
    actorId: string,
    command: TCommand,
  ): ValidationResult;

  applyCommand(
    state: Readonly<TFullState>,
    actorId: string,
    command: TCommand,
    rng: SeededRNG,
  ): ApplyResult<TFullState, TDomainEvent>;

  projectViewForPlayer(state: Readonly<TFullState>, playerId: string): TPlayerView;

  projectViewForSpectator(state: Readonly<TFullState>): TPlayerView;

  extractMatchResult?(state: Readonly<TFullState>): MatchSummary | null;
}
