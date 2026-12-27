export interface Placed {
  column: number;
  top: number;
}

/**
 * Packs cards of different heights like a pinboard: each goes under the shortest
 * column, in order. A full card starts below everything and spans all columns.
 */
export function pack(cards: { height: number; full?: boolean }[], columns: number, gap: number): { places: Placed[]; height: number } {
  const ends = Array<number>(columns).fill(0);
  const places = cards.map(({ height, full }) => {
    if (full) {
      const top = Math.max(...ends);
      ends.fill(top + height + gap);
      return { column: 0, top };
    }
    const top = Math.min(...ends);
    const column = ends.indexOf(top);
    ends[column] = top + height + gap;
    return { column, top };
  });
  return { places, height: cards.length ? Math.max(...ends) - gap : 0 };
}
