import type { SeededRNG } from './types.js';

/**
 * Deterministic PRNG based on Mulberry32.
 * Can fast-forward to any saved cursor so rehydrated snapshots continue
 * the exact same deterministic random sequence.
 */
export class DeterministicRNG implements SeededRNG {
  private readonly seed: number;
  private state: number;
  private cursor = 0;

  constructor(seed: number, initialCursor = 0) {
    this.seed = seed >>> 0;
    this.state = this.seed;
    if (initialCursor > 0) {
      for (let i = 0; i < initialCursor; i += 1) {
        this.nextFloat();
      }
    }
  }

  nextFloat(): number {
    this.cursor += 1;
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new Error(`Invalid nextInt bounds: [${min}, ${max}]`);
    }
    const span = max - min + 1;
    return min + Math.floor(this.nextFloat() * span);
  }

  shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = this.nextInt(0, i);
      const tmp = result[i];
      result[i] = result[j];
      result[j] = tmp;
    }
    return result;
  }

  getSeed(): number {
    return this.seed;
  }

  getCursor(): number {
    return this.cursor;
  }
}
