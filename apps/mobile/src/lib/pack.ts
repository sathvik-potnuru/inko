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
 */
export function pack(cards: { height: number; full?: boolean }[], columns: number, gap: number): { places: Placed[]; height: number } {
  let open: Placed[][] = Array.from({ length: columns }, () => []);
  let start = 0;
  const end = (column: Placed[]) => {
    const last = column.at(-1);
    return last ? last.top + last.height + gap : start;
  };
  /** Shares each column's empty space between its cards, and starts below them. */
  const level = () => {
    const bottom = Math.max(...open.map(end));
    for (const column of open) {
      const more = (bottom - end(column)) / column.length;
      column.forEach((p, i) => {
        p.top += more * i;
        p.height += more;
      });
    }
    open = open.map(() => []);
    start = bottom;
  };
  const places = cards.map(({ height, full }) => {
    if (full) {
      level();
      const place = { column: 0, top: start, height };
      start += height + gap;
      return place;
    }
    const ends = open.map(end);
    const top = Math.min(...ends);
    const place = { column: ends.indexOf(top), top, height };
    open[place.column]!.push(place);
    return place;
  });
  level();
  return { places, height: cards.length ? start - gap : 0 };
}
