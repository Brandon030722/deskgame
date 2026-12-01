import {
  LIFEBOAT_CHARACTER_BY_ID,
  type CharacterId,
  type ProvisionCard,
} from '@deskgame/shared';
import type { ActiveCombatState, LifeboatCharacterState, LifeboatFullState } from './state.js';

export function isWeaponCard(card: Readonly<ProvisionCard>): boolean {
  return (
    card.kind === 'oar' ||
    card.kind === 'blackjack' ||
    card.kind === 'knife' ||
    card.kind === 'gaffing_hook' ||
    card.kind === 'flare_gun'
  );
}

export function computeCharacterStrength(char: Readonly<LifeboatCharacterState>): number {
  const base = LIFEBOAT_CHARACTER_BY_ID[char.characterId].size;
  const weaponBonus = char.equippedCards.reduce((sum, card) => sum + card.combatBonus, 0);
  const liquidBonus = char.drankThisTurn ? 3 : 0;
  return base + weaponBonus + liquidBonus;
}

export function computeCombatSideStrengths(
  state: Readonly<LifeboatFullState>,
  combat: Readonly<ActiveCombatState>,
): { attackerStrength: number; defenderStrength: number } {
  const attackerSide: CharacterId[] = [combat.attacker, ...combat.attackerSupporters];
  const defenderSide: CharacterId[] = [combat.defender, ...combat.defenderSupporters];

  const attackerStrength = attackerSide.reduce(
    (sum, cid) => sum + computeCharacterStrength(state.characters[cid]),
    0,
  );
  const defenderStrength = defenderSide.reduce(
    (sum, cid) => sum + computeCharacterStrength(state.characters[cid]),
    0,
  );

  return { attackerStrength, defenderStrength };
}
