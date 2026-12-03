import { z } from 'zod';

export const FengshengCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('REVEAL_CHARACTER'),
  }),
  z.object({
    type: z.literal('PLAY_ACTION_CARD'),
    cardId: z.string().min(1),
    targetPlayerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('SEND_INTEL'),
    cardId: z.string().min(1),
    /** Required when sending a telegraph (直达) card */
    targetPlayerId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('RECEIVE_INTEL'),
  }),
  z.object({
    type: z.literal('PASS_INTEL'),
  }),
  z.object({
    type: z.literal('DECRYPT_INTEL'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('INTERCEPT_INTEL'),
    cardId: z.string().min(1),
  }),
  z.object({
    type: z.literal('TRANSFER_INTEL'),
    cardId: z.string().min(1),
    targetPlayerId: z.string().min(1),
  }),
]);

export type FengshengCommand = z.infer<typeof FengshengCommandSchema>;
