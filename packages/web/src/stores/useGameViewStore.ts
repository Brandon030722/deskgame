import { create } from 'zustand';
import type {
  AvalonPlayerView,
  CatanPlayerView,
  FengshengPlayerView,
  LifeboatPlayerView,
  MatchSummary,
  SplendorPlayerView,
  UnoPlayerView,
} from '@deskgame/shared';
import { useUiDraftStore } from './useUiDraftStore';

export type AnyPlayerGameView =
  | SplendorPlayerView
  | LifeboatPlayerView
  | AvalonPlayerView
  | UnoPlayerView
  | CatanPlayerView
  | FengshengPlayerView;

interface GameViewState {
  roomId: string | null;
  seq: number;
  view: AnyPlayerGameView | null;
  matchSummary: MatchSummary | null;
  commandPending: boolean;
  setViewSync: (roomId: string, view: AnyPlayerGameView) => void;
  setMatchSummary: (summary: MatchSummary | null) => void;
  setCommandPending: (pending: boolean) => void;
  clearGameView: () => void;
}

export const useGameViewStore = create<GameViewState>((set, get) => ({
  roomId: null,
  seq: -1,
  view: null,
  matchSummary: null,
  commandPending: false,
  setViewSync: (roomId, view) => {
    const prev = get();
    if (prev.seq !== view.seq || prev.view?.phase !== view.phase || prev.roomId !== roomId) {
      useUiDraftStore.getState().resetDraft();
    }
    set({
      roomId,
      seq: view.seq,
      view,
    });
  },
  setMatchSummary: (matchSummary) => set({ matchSummary }),
  setCommandPending: (commandPending) => set({ commandPending }),
  clearGameView: () => {
    useUiDraftStore.getState().resetDraft();
    set({
      roomId: null,
      seq: -1,
      view: null,
      matchSummary: null,
      commandPending: false,
    });
  },
}));
