import { z } from 'zod';

export const AvalonVoteChoiceSchema = z.enum(['APPROVE', 'REJECT']);
export type AvalonVoteChoice = z.infer<typeof AvalonVoteChoiceSchema>;

export const AvalonQuestCardSchema = z.enum(['SUCCESS', 'FAIL']);
export type AvalonQuestCard = z.infer<typeof AvalonQuestCardSchema>;

export const AvalonCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PROPOSE_TEAM'),
    teamIds: z.array(z.string().min(1)).min(2).max(6),
    excaliburHolderId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('VOTE_TEAM'),
    vote: AvalonVoteChoiceSchema,
  }),
  z.object({
    type: z.literal('SUBMIT_QUEST_CARD'),
    result: AvalonQuestCardSchema,
  }),
  z.object({
    type: z.literal('USE_EXCALIBUR'),
    targetPlayerId: z.string().min(1).nullable(),
  }),
  z.object({
    type: z.literal('USE_LADY_OF_LAKE'),
    targetPlayerId: z.string().min(1),
  }),
  z.object({
    type: z.literal('ASSASSINATE'),
    targetPlayerId: z.string().min(1),
  }),
]);

export type AvalonCommand = z.infer<typeof AvalonCommandSchema>;
