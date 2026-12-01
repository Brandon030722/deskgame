import type { ComponentType } from 'react';
import type { CommandAck } from '@deskgame/shared';
import type { LoggedDomainEvent } from '../stores/useEventQueueStore';

export interface GameStageProps<
  TPlayerView = unknown,
  TCommand = unknown,
  TDomainEvent = LoggedDomainEvent,
> {
  view: TPlayerView;
  myPlayerId: string;
  isSpectator: boolean;
  commandPending: boolean;
  playerAvatars?: Record<string, string>;
  dispatchCommand: (command: TCommand) => Promise<CommandAck>;
  recentEvents: TDomainEvent[];
  onBackToShelf: () => void;
}

export interface GameClientPlugin<
  TPlayerView = unknown,
  TCommand = unknown,
  TDomainEvent = LoggedDomainEvent,
> {
  gameId: string;
  displayName: string;
  StageComponent: ComponentType<GameStageProps<TPlayerView, TCommand, TDomainEvent>>;
  quickPhrases?: string[];
}
