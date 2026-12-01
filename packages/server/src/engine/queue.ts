import type { CommandAck } from '@deskgame/shared';

interface RoomQueueEntry {
  tail: Promise<void>;
  ackCache: Map<string, CommandAck>;
  ackOrder: string[];
}

export class RoomExecutionQueue {
  private readonly rooms = new Map<string, RoomQueueEntry>();
  private readonly maxCachePerRoom: number;

  constructor(maxCachePerRoom = 200) {
    this.maxCachePerRoom = maxCachePerRoom;
  }

  private getOrCreateEntry(roomId: string): RoomQueueEntry {
    let entry = this.rooms.get(roomId);
    if (!entry) {
      entry = {
        tail: Promise.resolve(),
        ackCache: new Map(),
        ackOrder: [],
      };
      this.rooms.set(roomId, entry);
    }
    return entry;
  }

  async runCommand(
    roomId: string,
    commandId: string,
    task: () => Promise<CommandAck> | CommandAck,
  ): Promise<CommandAck> {
    const entry = this.getOrCreateEntry(roomId);

    const run = async (): Promise<CommandAck> => {
      const cached = entry.ackCache.get(commandId);
      if (cached) {
        return { ...cached, deduplicated: true };
      }
      const ack = await task();
      entry.ackCache.set(commandId, ack);
      entry.ackOrder.push(commandId);
      if (entry.ackOrder.length > this.maxCachePerRoom) {
        const oldest = entry.ackOrder.shift();
        if (oldest !== undefined) {
          entry.ackCache.delete(oldest);
        }
      }
      return ack;
    };

    const resultPromise = entry.tail.then(run, run);
    entry.tail = resultPromise.then(
      () => undefined,
      () => undefined,
    );
    return resultPromise;
  }

  async runExclusive<T>(roomId: string, task: () => Promise<T> | T): Promise<T> {
    const entry = this.getOrCreateEntry(roomId);
    const resultPromise = entry.tail.then(() => task(), () => task());
    entry.tail = resultPromise.then(
      () => undefined,
      () => undefined,
    );
    return resultPromise;
  }

  clearRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }
}
