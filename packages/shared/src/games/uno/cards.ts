export type UnoColor = 'red' | 'yellow' | 'green' | 'blue';
export type UnoCardColor = UnoColor | 'wild';

export type UnoCardKind =
  | 'number'
  | 'skip'
  | 'reverse'
  | 'draw_two'
  | 'wild'
  | 'wild_draw_four';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  kind: UnoCardKind;
  /** 0-9 when kind === 'number' */
  value?: number;
  /** Official scoring value when held in losers' hands */
  points: number;
}

export const UNO_COLORS: readonly UnoColor[] = ['red', 'yellow', 'green', 'blue'] as const;

export function createStandardUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let seq = 1;

  for (const color of UNO_COLORS) {
    // One 0 per color
    deck.push({
      id: `uno_${seq++}_${color}_0`,
      color,
      kind: 'number',
      value: 0,
      points: 0,
    });

    // Two of each 1-9 per color
    for (let num = 1; num <= 9; num += 1) {
      for (let copy = 0; copy < 2; copy += 1) {
        deck.push({
          id: `uno_${seq++}_${color}_${num}`,
          color,
          kind: 'number',
          value: num,
          points: num,
        });
      }
    }

    // Two each of Skip, Reverse, Draw Two per color
    const actions: Array<'skip' | 'reverse' | 'draw_two'> = ['skip', 'reverse', 'draw_two'];
    for (const kind of actions) {
      for (let copy = 0; copy < 2; copy += 1) {
        deck.push({
          id: `uno_${seq++}_${color}_${kind}`,
          color,
          kind,
          points: 20,
        });
      }
    }
  }

  // Four Wild & Four Wild Draw Four
  for (let i = 0; i < 4; i += 1) {
    deck.push({
      id: `uno_${seq++}_wild`,
      color: 'wild',
      kind: 'wild',
      points: 50,
    });
  }
  for (let i = 0; i < 4; i += 1) {
    deck.push({
      id: `uno_${seq++}_wild4`,
      color: 'wild',
      kind: 'wild_draw_four',
      points: 50,
    });
  }

  return deck;
}
