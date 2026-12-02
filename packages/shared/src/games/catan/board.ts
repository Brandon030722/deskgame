export const CATAN_RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'] as const;
export type CatanResource = (typeof CATAN_RESOURCES)[number];

export type CatanTerrain =
  | 'forest'
  | 'hills'
  | 'pasture'
  | 'fields'
  | 'mountains'
  | 'desert';

export type CatanHarborType = 'generic' | CatanResource;

export type CatanDevCardKind =
  | 'knight'
  | 'victory_point'
  | 'road_building'
  | 'year_of_plenty'
  | 'monopoly';

export type CatanPlayerColor = 'red' | 'blue' | 'orange' | 'white';

export const CATAN_PLAYER_COLORS: readonly CatanPlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
] as const;

export const TERRAIN_TO_RESOURCE: Record<CatanTerrain, CatanResource | null> = {
  forest: 'wood',
  hills: 'brick',
  pasture: 'sheep',
  fields: 'wheat',
  mountains: 'ore',
  desert: null,
};

export const CATAN_RESOURCE_LABELS: Record<CatanResource, string> = {
  wood: '木材',
  brick: '砖块',
  sheep: '羊毛',
  wheat: '小麦',
  ore: '矿石',
};

export const CATAN_TERRAIN_LABELS: Record<CatanTerrain, string> = {
  forest: '森林',
  hills: '丘陵',
  pasture: '牧场',
  fields: '农田',
  mountains: '矿山',
  desert: '沙漠',
};

export const CATAN_BUILD_COSTS: Record<
  'road' | 'settlement' | 'city' | 'dev_card',
  Partial<Record<CatanResource, number>>
> = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  dev_card: { sheep: 1, wheat: 1, ore: 1 },
};

export const CATAN_PIECE_LIMITS = {
  roads: 15,
  settlements: 5,
  cities: 4,
} as const;

export const CATAN_STANDARD_TERRAINS: readonly CatanTerrain[] = [
  'forest',
  'forest',
  'forest',
  'forest',
  'pasture',
  'pasture',
  'pasture',
  'pasture',
  'fields',
  'fields',
  'fields',
  'fields',
  'hills',
  'hills',
  'hills',
  'mountains',
  'mountains',
  'mountains',
  'desert',
] as const;

export const CATAN_NUMBER_TOKENS: readonly number[] = [
  2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12,
] as const;

export const CATAN_STANDARD_HARBORS: readonly CatanHarborType[] = [
  'generic',
  'wood',
  'generic',
  'brick',
  'sheep',
  'generic',
  'wheat',
  'ore',
  'generic',
] as const;

export const CATAN_DEV_DECK_COMPOSITION: readonly CatanDevCardKind[] = [
  ...Array<CatanDevCardKind>(14).fill('knight'),
  ...Array<CatanDevCardKind>(5).fill('victory_point'),
  ...Array<CatanDevCardKind>(2).fill('road_building'),
  ...Array<CatanDevCardKind>(2).fill('year_of_plenty'),
  ...Array<CatanDevCardKind>(2).fill('monopoly'),
];

export const CATAN_DICE_PIPS: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

export interface CatanHexTopology {
  id: string;
  q: number;
  r: number;
  cx: number;
  cy: number;
  vertexIds: string[];
  edgeIds: string[];
  adjacentHexIds: string[];
}

export interface CatanVertexTopology {
  id: string;
  x: number;
  y: number;
  hexIds: string[];
  adjacentVertexIds: string[];
  adjacentEdgeIds: string[];
}

export interface CatanEdgeTopology {
  id: string;
  v1: string;
  v2: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mx: number;
  my: number;
  hexIds: string[];
}

export interface CatanHarborSlot {
  slotIndex: number;
  edgeId: string;
  vertexIds: [string, string];
  /** Outward sea coordinate where the harbor pier badge renders */
  px: number;
  py: number;
}

export interface CatanBoardTopology {
  hexSize: number;
  hexes: CatanHexTopology[];
  vertices: CatanVertexTopology[];
  edges: CatanEdgeTopology[];
  harborSlots: CatanHarborSlot[];
  hexById: Record<string, CatanHexTopology>;
  vertexById: Record<string, CatanVertexTopology>;
  edgeById: Record<string, CatanEdgeTopology>;
}

const SQRT3 = Math.sqrt(3);
const HEX_SIZE = 58;

function buildCatanTopology(): CatanBoardTopology {
  const coords: Array<{ q: number; r: number }> = [];
  for (let r = -2; r <= 2; r += 1) {
    for (let q = -2; q <= 2; q += 1) {
      if (Math.abs(q + r) <= 2) {
        coords.push({ q, r });
      }
    }
  }

  const vertexKeyToId = new Map<string, string>();
  const vertices: CatanVertexTopology[] = [];
  const edgeKeyToId = new Map<string, string>();
  const edges: CatanEdgeTopology[] = [];
  const hexes: CatanHexTopology[] = [];

  const getOrCreateVertex = (x: number, y: number): string => {
    const key = `${Math.round(x * 10)}_${Math.round(y * 10)}`;
    const existing = vertexKeyToId.get(key);
    if (existing) return existing;
    const id = `v${vertices.length}`;
    vertexKeyToId.set(key, id);
    vertices.push({
      id,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      hexIds: [],
      adjacentVertexIds: [],
      adjacentEdgeIds: [],
    });
    return id;
  };

  const getOrCreateEdge = (a: string, b: string): string => {
    const [v1, v2] = a < b ? [a, b] : [b, a];
    const key = `${v1}_${v2}`;
    const existing = edgeKeyToId.get(key);
    if (existing) return existing;
    const id = `e${edges.length}`;
    edgeKeyToId.set(key, id);
    const va = vertices.find((v) => v.id === v1)!;
    const vb = vertices.find((v) => v.id === v2)!;
    edges.push({
      id,
      v1,
      v2,
      x1: va.x,
      y1: va.y,
      x2: vb.x,
      y2: vb.y,
      mx: Math.round(((va.x + vb.x) / 2) * 100) / 100,
      my: Math.round(((va.y + vb.y) / 2) * 100) / 100,
      hexIds: [],
    });
    if (!va.adjacentVertexIds.includes(v2)) va.adjacentVertexIds.push(v2);
    if (!vb.adjacentVertexIds.includes(v1)) vb.adjacentVertexIds.push(v1);
    if (!va.adjacentEdgeIds.includes(id)) va.adjacentEdgeIds.push(id);
    if (!vb.adjacentEdgeIds.includes(id)) vb.adjacentEdgeIds.push(id);
    return id;
  };

  coords.forEach(({ q, r }, idx) => {
    const id = `h${idx}`;
    const cx = Math.round(HEX_SIZE * SQRT3 * (q + r / 2) * 100) / 100;
    const cy = Math.round(HEX_SIZE * 1.5 * r * 100) / 100;

    const vIds: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const angleRad = ((60 * i - 30) * Math.PI) / 180;
      const vx = cx + HEX_SIZE * Math.cos(angleRad);
      const vy = cy + HEX_SIZE * Math.sin(angleRad);
      const vId = getOrCreateVertex(vx, vy);
      vIds.push(vId);
      const v = vertices.find((node) => node.id === vId)!;
      if (!v.hexIds.includes(id)) v.hexIds.push(id);
    }

    const eIds: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const eId = getOrCreateEdge(vIds[i], vIds[(i + 1) % 6]);
      eIds.push(eId);
      const e = edges.find((edge) => edge.id === eId)!;
      if (!e.hexIds.includes(id)) e.hexIds.push(id);
    }

    hexes.push({
      id,
      q,
      r,
      cx,
      cy,
      vertexIds: vIds,
      edgeIds: eIds,
      adjacentHexIds: [],
    });
  });

  // Compute adjacent hexes (cube distance === 1)
  for (let i = 0; i < hexes.length; i += 1) {
    for (let j = i + 1; j < hexes.length; j += 1) {
      const dq = hexes[i].q - hexes[j].q;
      const dr = hexes[i].r - hexes[j].r;
      const ds = -hexes[i].q - hexes[i].r - (-hexes[j].q - hexes[j].r);
      const dist = (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
      if (dist === 1) {
        hexes[i].adjacentHexIds.push(hexes[j].id);
        hexes[j].adjacentHexIds.push(hexes[i].id);
      }
    }
  }

  // Pick 9 evenly spaced coastal perimeter edges for official harbors
  const coastalEdges = edges
    .filter((e) => e.hexIds.length === 1)
    .sort((a, b) => Math.atan2(a.my, a.mx) - Math.atan2(b.my, b.mx));

  const harborIndices = [0, 3, 7, 10, 13, 17, 20, 23, 27];
  const harborSlots: CatanHarborSlot[] = harborIndices.map((coastalIdx, slotIndex) => {
    const edge = coastalEdges[coastalIdx];
    const len = Math.hypot(edge.mx, edge.my) || 1;
    const px = Math.round((edge.mx + (edge.mx / len) * 34) * 100) / 100;
    const py = Math.round((edge.my + (edge.my / len) * 34) * 100) / 100;
    return {
      slotIndex,
      edgeId: edge.id,
      vertexIds: [edge.v1, edge.v2],
      px,
      py,
    };
  });

  const hexById: Record<string, CatanHexTopology> = Object.fromEntries(
    hexes.map((h) => [h.id, h]),
  );
  const vertexById: Record<string, CatanVertexTopology> = Object.fromEntries(
    vertices.map((v) => [v.id, v]),
  );
  const edgeById: Record<string, CatanEdgeTopology> = Object.fromEntries(
    edges.map((e) => [e.id, e]),
  );

  return {
    hexSize: HEX_SIZE,
    hexes,
    vertices,
    edges,
    harborSlots,
    hexById,
    vertexById,
    edgeById,
  };
}

export const CATAN_TOPOLOGY: CatanBoardTopology = buildCatanTopology();

export function emptyResourceBundle(): Record<CatanResource, number> {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function totalResources(bundle: Partial<Record<CatanResource, number>>): number {
  return CATAN_RESOURCES.reduce((sum, r) => sum + (bundle[r] ?? 0), 0);
}
