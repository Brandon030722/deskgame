import { z } from 'zod';
import { CHARACTER_IDS } from './cards.js';

export const CharacterIdSchema = z.enum(CHARACTER_IDS);

export const LifeboatCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PICK_PROVISION'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('EQUIP_CARD'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('GIVE_CARD'),
    targetCharacterId: CharacterIdSchema,
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('PROPOSE_TRADE'),
    targetCharacterId: CharacterIdSchema,
    offeredCardIds: z.array(z.string().min(1)).min(1),
    requestedCardIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    type: z.literal('RESPOND_TRADE'),
    accept: z.boolean(),
  }),
  z.object({
    type: z.literal('DO_NOTHING'),
  }),
  z.object({
    type: z.literal('START_ROW'),
  }),
  z.object({
    type: z.literal('RESOLVE_ROW_CHOICE'),
    keepInRowStackIds: z.array(z.string().min(1)),
  }),
  z.object({
    type: z.literal('REQUEST_SEAT_CHANGE'),
    targetCharacterId: CharacterIdSchema,
  }),
  z.object({
    type: z.literal('REQUEST_MUG'),
    targetCharacterId: CharacterIdSchema,
    targetSource: z.enum(['EQUIPPED', 'HAND']),
    equippedCardId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('USE_SPECIAL_CARD'),
    cardId: z.string().min(1),
    targetCharacterId: CharacterIdSchema.optional(),
  }),
  z.object({
    type: z.literal('DRINK_LIQUID_COURAGE'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('SHARE_LIQUID_COURAGE'),
  }),
  z.object({
    type: z.literal('RESPOND_CANNIBALISM'),
    decision: z.enum(['ALLOW', 'FIGHT']),
  }),
  z.object({
    type: z.literal('RESPOND_DEMAND'),
    decision: z.enum(['ACCEPT', 'FIGHT']),
  }),
  z.object({
    type: z.literal('DECLARE_COMBAT_SIDE'),
    side: z.enum(['ATTACKER', 'DEFENDER', 'NEUTRAL']),
  }),
  z.object({
    type: z.literal('PLAY_COMBAT_WEAPON'),
    cardId: z.string().min(1).nullable(),
  }),
  z.object({
    type: z.literal('SELECT_NAVIGATION_CARD'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('RESPOND_OVERBOARD'),
    action: z.enum(['PASS', 'THROW_LIFE_PRESERVER', 'PLAY_CHUM']),
    cardId: z.string().min(1).optional(),
    targetCharacterId: CharacterIdSchema.optional(),
  }),
  z.object({
    type: z.literal('RESPOND_THIRST'),
    action: z.enum(['PASS', 'USE_WATER']),
    cardId: z.string().min(1).optional(),
    targetCharacterId: CharacterIdSchema.optional(),
  }),
]);

export type LifeboatCommand = z.infer<typeof LifeboatCommandSchema>;
