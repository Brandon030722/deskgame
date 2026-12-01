import { create } from 'zustand';
import type {
  PlatformPresenceSnapshot,
  RoomChatMessage,
  RoomState,
  RoomSummary,
} from '@deskgame/shared';

interface RoomStoreState {
  openRooms: RoomSummary[];
  currentRoom: RoomState | null;
  lobbyModalOpen: boolean;
  joinedRoomPassword: string;
  chatMessages: RoomChatMessage[];
  presence: PlatformPresenceSnapshot | null;
  socketConnected: boolean;
  reconnecting: boolean;
  setOpenRooms: (rooms: RoomSummary[]) => void;
  setCurrentRoom: (room: RoomState | null) => void;
  setLobbyModalOpen: (open: boolean) => void;
  setJoinedRoomPassword: (pwd: string) => void;
  appendChatMessage: (msg: RoomChatMessage) => void;
  setPresence: (presence: PlatformPresenceSnapshot) => void;
  setSocketStatus: (connected: boolean, reconnecting: boolean) => void;
  clearRoom: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  openRooms: [],
  currentRoom: null,
  lobbyModalOpen: false,
  joinedRoomPassword: '',
  chatMessages: [],
  presence: null,
  socketConnected: false,
  reconnecting: false,
  setOpenRooms: (openRooms) => set({ openRooms }),
  setCurrentRoom: (currentRoom) => set({ currentRoom }),
  setLobbyModalOpen: (lobbyModalOpen) => set({ lobbyModalOpen }),
  setJoinedRoomPassword: (joinedRoomPassword) => set({ joinedRoomPassword }),
  appendChatMessage: (msg) =>
    set((prev) => ({
      chatMessages: [...prev.chatMessages.slice(-49), msg],
    })),
  setPresence: (presence) => set({ presence }),
  setSocketStatus: (socketConnected, reconnecting) =>
    set({ socketConnected, reconnecting }),
  clearRoom: () =>
    set({
      currentRoom: null,
      lobbyModalOpen: false,
      joinedRoomPassword: '',
      chatMessages: [],
    }),
}));
