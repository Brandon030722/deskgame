import {
  JEWEL_SET_POINTS,
  LIFEBOAT_CHARACTER_BY_ID,
  type CharacterId,
  type MatchSummary,
  type PlayerRankEntry,
} from '@deskgame/shared';
import { isCharacterAlive, type LifeboatCharacterState, type LifeboatFullState } from './state.js';

export interface LifeboatScoreBreakdown {
  characterId: CharacterId;
  playerId: string;
  playerName: string;
  survivalScore: number;
  treasureScore: number;
  loveScore: number;
  hateScore: number;
  totalScore: number;
}

export function calculateTreasureScore(char: Readonly<LifeboatCharacterState>): number {
  if (!char.inBoat) {
    return 0;
  }

  const allCards = [...char.hand, ...char.equippedCards];
  let cashCount = 0;
  let paintingPoints = 0;
  let jewelCount = 0;

  for (const card of allCards) {
    if (card.kind === 'cash') {
      cashCount += 1;
    } else if (card.kind === 'painting') {
      paintingPoints += card.treasurePoints;
    } else if (card.kind === 'jewel') {
      jewelCount += 1;
    }
  }

  const cashScore = char.characterId === 'captain' ? cashCount * 2 : cashCount;
  const paintingScore =
    char.characterId === 'sir_stephen' ? paintingPoints * 2 : paintingPoints;
  const baseJewel = JEWEL_SET_POINTS[Math.min(3, jewelCount)];
  const jewelScore = char.characterId === 'lady_lauren' ? baseJewel * 2 : baseJewel;

  return cashScore + paintingScore + jewelScore;
}

export function calculateLifeboatScores(
  state: Readonly<LifeboatFullState>,
): LifeboatScoreBreakdown[] {
  const activeChars = state.activeCharacterIds.map((cid) => state.characters[cid]);

  return activeChars.map((char) => {
    const def = LIFEBOAT_CHARACTER_BY_ID[char.characterId];
    const alive = isCharacterAlive(char);
    const isNarcissist = char.loveTarget === char.characterId;
    const isPsychopath = char.hateTarget === char.characterId;

    let survivalScore = 0;
    if (isPsychopath) {
      // Psychopath scores no survival points unless also a Narcissist (scores survival once)
      survivalScore = isNarcissist && alive ? def.survivalPoints : 0;
    } else if (isNarcissist) {
      // Narcissist scores own survival points twice
      survivalScore = alive ? def.survivalPoints * 2 : 0;
    } else {
      survivalScore = alive ? def.survivalPoints : 0;
    }

    const treasureScore = calculateTreasureScore(char);

    let loveScore = 0;
    if (!isNarcissist) {
      const lovedChar = state.characters[char.loveTarget];
      if (lovedChar && isCharacterAlive(lovedChar)) {
        loveScore = LIFEBOAT_CHARACTER_BY_ID[lovedChar.characterId].survivalPoints;
      }
    }

    let hateScore = 0;
    if (isPsychopath) {
      for (const other of activeChars) {
        if (other.characterId !== char.characterId && !isCharacterAlive(other)) {
          hateScore += LIFEBOAT_CHARACTER_BY_ID[other.characterId].size;
        }
      }
    } else {
      const hatedChar = state.characters[char.hateTarget];
      if (hatedChar && !isCharacterAlive(hatedChar)) {
        hateScore = LIFEBOAT_CHARACTER_BY_ID[hatedChar.characterId].size;
      }
    }

    return {
      characterId: char.characterId,
      playerId: char.playerId,
      playerName: char.playerName,
      survivalScore,
      treasureScore,
      loveScore,
      hateScore,
      totalScore: survivalScore + treasureScore + loveScore + hateScore,
    };
  });
}

export function determineLifeboatWinners(scores: readonly LifeboatScoreBreakdown[]): string[] {
  let best = Number.NEGATIVE_INFINITY;
  let winners: string[] = [];
  for (const s of scores) {
    if (s.totalScore > best) {
      best = s.totalScore;
      winners = [s.playerId];
    } else if (s.totalScore === best) {
      winners.push(s.playerId);
    }
  }
  return winners;
}

export function buildLifeboatMatchSummary(state: Readonly<LifeboatFullState>): MatchSummary {
  const scores = calculateLifeboatScores(state);
  const sorted = [...scores].sort((a, b) => b.totalScore - a.totalScore);
  const rankings: PlayerRankEntry[] = sorted.map((entry, idx) => {
    const rank = sorted.findIndex((x) => x.totalScore === entry.totalScore) + 1;
    const char = state.characters[entry.characterId];
    return {
      playerId: entry.playerId,
      nickname: entry.playerName,
      rank: idx >= 0 ? rank : 1,
      score: entry.totalScore,
      breakdown: {
        character: LIFEBOAT_CHARACTER_BY_ID[entry.characterId].name,
        alive: isCharacterAlive(char),
        survivalScore: entry.survivalScore,
        treasureScore: entry.treasureScore,
        loveScore: entry.loveScore,
        hateScore: entry.hateScore,
      },
    };
  });

  return {
    gameId: 'lifeboat',
    winnerIds: determineLifeboatWinners(scores),
    rankings,
    totalTurnsOrDays: state.day,
  };
}
