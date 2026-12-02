import { z } from 'zod';

const UnoColorSchema = z.enum(['red', 'yellow', 'green', 'blue']);

export const UnoCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PLAY_CARD'),
    cardId: z.string().min(1),
    chosenColor: UnoColorSchema.optional(),
    declareUno: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('DRAW_CARD'),
  }),
  z.object({
    type: z.literal('PLAY_DRAWN_CARD'),
    chosenColor: UnoColorSchema.optional(),
    declareUno: z.boolean().optional(),
  }),
  z.object({
    type: z.literal('PASS_AFTER_DRAW'),
  }),
  z.object({
    type: z.literal('ACCEPT_PENALTY'),
  }),
  z.object({
    type: z.literal('CHALLENGE_WILD4'),
  }),
  z.object({
    type: z.literal('CHOOSE_SWAP_TARGET'),
    targetPlayerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('CALL_UNO'),
  }),
  z.object({
    type: z.literal('CATCH_UNO'),
    targetPlayerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('JUMP_IN'),
    cardId: z.string().min(1),
    declareUno: z.boolean().optional(),
  }),
]);

export type UnoCommand = z.infer<typeof UnoCommandSchema>;
