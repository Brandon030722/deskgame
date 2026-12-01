import { create } from 'zustand';
import type { GemColor } from '@deskgame/shared';

export type LifeboatUiActionMode = 'NONE' | 'SWAP' | 'MUG';

interface UiDraftState {
  splendorDraftDiff: GemColor[];
  selectedSplendorCardId: string | null;
  lifeboatActionMode: LifeboatUiActionMode;
  setSplendorDraftDiff: (colors: GemColor[]) => void;
  setSelectedSplendorCardId: (cardId: string | null) => void;
  setLifeboatActionMode: (mode: LifeboatUiActionMode) => void;
  resetDraft: () => void;
}

export const useUiDraftStore = create<UiDraftState>((set) => ({
  splendorDraftDiff: [],
  selectedSplendorCardId: null,
  lifeboatActionMode: 'NONE',
  setSplendorDraftDiff: (colors) => set({ splendorDraftDiff: colors }),
  setSelectedSplendorCardId: (cardId) => set({ selectedSplendorCardId: cardId }),
  setLifeboatActionMode: (mode) => set({ lifeboatActionMode: mode }),
  resetDraft: () =>
    set({
      splendorDraftDiff: [],
      selectedSplendorCardId: null,
      lifeboatActionMode: 'NONE',
    }),
}));
