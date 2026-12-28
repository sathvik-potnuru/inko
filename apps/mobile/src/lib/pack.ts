/** A laptop's board. Larger rooms show the same board, enlarged. */
const DESIGN = { width: 1100, height: 680 };
const MOST_ZOOM = 1.5;

/** How much to enlarge the board so it suits the room it has. Never smaller than normal. */
export const zoomFor = (width: number, height: number) =>
  Math.min(MOST_ZOOM, Math.max(1, Math.min(width / DESIGN.width, height / DESIGN.height)));

export interface Placed {
  column: number;
  top: number;
  /** At least the card's own height. More when its column had room left. */
  height: number;
}

/**
 * Packs cards of different heights like a pinboard: each goes under the shortest
 * column, in order. A full card starts below everything and spans all columns.
 * Cards in shorter columns grow a little, so every column ends on the same line.
 *
 * @param fill the height to reach, when the cards alone would end sooner
 * @param cards `grow` is a card's share of its column's empty space, 1 if not set
 */
export function pack(cards: { height: number; full?: boolean; grow?: number }[], columns: number, gap: number, fill = 0): { places: Placed[]; height: number } {
  let open: (Placed & { grow: number })[][] = Array.from({ length: columns }, () => []);
  let start = 0;
  const end = (column: Placed[]) => {
    const last = column.at(-1);
    return last ? last.top + last.height + gap : start;
  };
  /** Shares each column's empty space between its cards, and starts below them. */
  const level = (least = 0) => {
    const bottom = Math.max(least, ...open.map(end));
    for (const column of open) {
      const share = (bottom - end(column)) / column.reduce((sum, p) => sum + p.grow, 0);
      let moved = 0;
      for (const p of column) {
        p.top += moved;
        p.height += share * p.grow;
        moved += share * p.grow;
      }
    }
    open = open.map(() => []);
    start = bottom;
  };
  const places = cards.map(({ height, full, grow = 1 }) => {
    if (full) {
      level();
      const place = { column: 0, top: start, height };
      start += height + gap;
      return place;
    }
    const ends = open.map(end);
    const top = Math.min(...ends);
    const place = { column: ends.indexOf(top), top, height, grow };
    open[place.column]!.push(place);
    return place;
  });
  level(cards.length && fill ? fill + gap : 0);
  return { places: places.map(({ column, top, height }) => ({ column, top, height })), height: cards.length ? start - gap : 0 };
}
