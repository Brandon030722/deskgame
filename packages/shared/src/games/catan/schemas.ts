import { z } from 'zod';
import { CATAN_RESOURCES } from './board.js';

export const CatanResourceSchema = z.enum(CATAN_RESOURCES);

export const ResourceBundlePartialSchema = z.object({
  wood: z.number().int().min(0).max(50).optional(),
  brick: z.number().int().min(0).max(50).optional(),
  sheep: z.number().int().min(0).max(50).optional(),
  wheat: z.number().int().min(0).max(50).optional(),
  ore: z.number().int().min(0).max(50).optional(),
});

export const CatanCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('PLACE_SETUP_SETTLEMENT'),
    vertexId: z.string().min(1),
  }),
  z.object({
    type: z.literal('PLACE_SETUP_ROAD'),
    edgeId: z.string().min(1),
  }),
  z.object({
    type: z.literal('ROLL_DICE'),
  }),
  z.object({
    type: z.literal('DISCARD_RESOURCES'),
    resources: ResourceBundlePartialSchema,
  }),
  z.object({
    type: z.literal('MOVE_ROBBER'),
    hexId: z.string().min(1),
    stealTargetId: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal('BUILD_ROAD'),
    edgeId: z.string().min(1),
  }),
  z.object({
    type: z.literal('BUILD_SETTLEMENT'),
    vertexId: z.string().min(1),
  }),
  z.object({
    type: z.literal('UPGRADE_CITY'),
    vertexId: z.string().min(1),
  }),
  z.object({
    type: z.literal('BUY_DEV_CARD'),
  }),
  z.object({
    type: z.literal('PLAY_DEV_CARD'),
    cardId: z.string().min(1),
    targetResource: CatanResourceSchema.optional(),
    secondResource: CatanResourceSchema.optional(),
  }),
  z.object({
    type: z.literal('PLACE_FREE_ROAD'),
    edgeId: z.string().min(1),
  }),
  z.object({
    type: z.literal('TRADE_BANK'),
    give: CatanResourceSchema,
    receive: CatanResourceSchema,
  }),
  z.object({
    type: z.literal('PROPOSE_TRADE'),
    give: ResourceBundlePartialSchema,
    want: ResourceBundlePartialSchema,
  }),
  z.object({
    type: z.literal('RESPOND_TRADE'),
    accept: z.boolean(),
  }),
  z.object({
    type: z.literal('CANCEL_TRADE'),
  }),
  z.object({
    type: z.literal('SPEND_WELFARE'),
    resource: CatanResourceSchema,
  }),
  z.object({
    type: z.literal('END_TURN'),
  }),
]);

export type CatanCommand = z.infer<typeof CatanCommandSchema>;
