import { describe, expect, it } from 'vitest';
import { DeterministicRNG, RoomExecutionQueue } from '../index.js';

describe('Engine Kernel', () => {
  it('DeterministicRNG reproduces identical sequence from seed and cursor', () => {
    const rngA = new DeterministicRNG(123456);
    const firstBatch = [
      rngA.nextFloat(),
      rngA.nextInt(1, 100),
      ...rngA.shuffle([1, 2, 3, 4, 5, 6]),
    ];
    const savedCursor = rngA.getCursor();
    const expectedNext = [rngA.nextFloat(), rngA.nextInt(0, 9), ...rngA.shuffle(['a', 'b', 'c'])];

    const rngB = new DeterministicRNG(123456, savedCursor);
    const restoredNext = [rngB.nextFloat(), rngB.nextInt(0, 9), ...rngB.shuffle(['a', 'b', 'c'])];

    expect(firstBatch.length).toBe(8);
    expect(restoredNext).toEqual(expectedNext);
  });

  it('RoomExecutionQueue serializes concurrent commands and deduplicates commandId', async () => {
    const queue = new RoomExecutionQueue(5);
    const trace: string[] = [];

    const p1 = queue.runCommand('room-1', 'cmd-1', async () => {
      await new Promise((r) => setTimeout(r, 15));
      trace.push('cmd-1');
      return { ok: true, commandId: 'cmd-1', seq: 1 };
    });

    const p2 = queue.runCommand('room-1', 'cmd-2', async () => {
      trace.push('cmd-2');
      return { ok: true, commandId: 'cmd-2', seq: 2 };
    });

    const [ack1, ack2] = await Promise.all([p1, p2]);
    expect(trace).toEqual(['cmd-1', 'cmd-2']);
    expect(ack1.seq).toBe(1);
    expect(ack2.seq).toBe(2);

    const dupAck1 = await queue.runCommand('room-1', 'cmd-1', () => {
      throw new Error('Should not re-execute duplicated commandId');
    });
    expect(dupAck1.ok).toBe(true);
    expect(dupAck1.seq).toBe(1);
    expect(dupAck1.deduplicated).toBe(true);
  });
});
