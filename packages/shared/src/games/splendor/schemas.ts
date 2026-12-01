import { z } from 'zod';
import { GEM_COLORS, TOKEN_COLORS } from './cards.js';

export const GemColorSchema = z.enum(GEM_COLORS);
export const TokenColorSchema = z.enum(TOKEN_COLORS);
export const CardTierSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

const TokenPartialRecordSchema = z
  .object({
    white: z.number().int().min(0).max(10).optional(),
    blue: z.number().int().min(0).max(10).optional(),
    green: z.number().int().min(0).max(10).optional(),
    red: z.number().int().min(0).max(10).optional(),
    black: z.number().int().min(0).max(10).optional(),
    gold: z.number().int().min(0).max(5).optional(),
  })
  .strict();

export const SplendorCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('TAKE_DIFFERENT_GEMS'),
    colors: z.array(GemColorSchema).min(1).max(3),
  }),
  z.object({
    type: z.literal('TAKE_SAME_GEMS'),
    color: GemColorSchema,
  }),
  z.object({
    type: z.literal('RESERVE_CARD'),
    source: z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('MARKET'),
        cardId: z.string().min(1),
      }),
      z.object({
        kind: z.literal('DECK_TOP'),
        tier: CardTierSchema,
        deckType: z.enum(['BASE', 'ORIENT']).optional(),
      }),
    ]),
  }),
  z.object({
    type: z.literal('PURCHASE_CARD'),
    source: z.enum(['MARKET', 'RESERVED']),
    cardId: z.string().min(1),
    payment: TokenPartialRecordSchema.optional(),
    useDoubleGoldCount: z.number().int().min(0).max(5).optional(),
    discardBonusCardIds: z.array(z.string().min(1)).optional(),
  }),
  z.object({
    type: z.literal('DISCARD_GEMS'),
    tokens: TokenPartialRecordSchema,
  }),
  z.object({
    type: z.literal('CHOOSE_NOBLE'),
    nobleId: z.string().min(1),
  }),
  z.object({
    type: z.literal('CHOOSE_CITY'),
    cityId: z.string().min(1),
  }),
  z.object({
    type: z.literal('TAKE_BONUS_GEM'),
    color: GemColorSchema,
  }),
  z.object({
    type: z.literal('CHOOSE_SATCHEL_COLOR'),
    color: GemColorSchema,
  }),
  z.object({
    type: z.literal('RESERVE_NOBLE'),
    nobleId: z.string().min(1),
  }),
  z.object({
    type: z.literal('TAKE_FREE_CARD'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('STRONGHOLD_ACTION'),
    action: z.enum(['PLACE', 'REMOVE', 'SKIP']),
    cardId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('SKIP_BONUS_PURCHASE'),
  }),
  z.object({
    type: z.literal('PASS_TURN'),
  }),
]);

export type SplendorCommand = z.infer<typeof SplendorCommandSchema>;
