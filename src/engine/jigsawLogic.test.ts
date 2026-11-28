import { describe, expect, it } from 'vitest';
import {
  applyPieceMove,
  countCorrectPieces,
  createEmptyPlacements,
  getUnplacedPieceIds,
  isPuzzleSolved,
} from './jigsawLogic';

describe('jigsawLogic', () => {
  it('initializes empty placements and tracks unplaced pieces', () => {
    const p = createEmptyPlacements(3);
    expect(p).toHaveLength(9);
    expect(getUnplacedPieceIds(3, p)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(isPuzzleSolved(3, p)).toBe(false);
  });

  it('places, swaps, and detects puzzle completion', () => {
    let p = createEmptyPlacements(3);
    p = applyPieceMove(p, 2, 0);
    p = applyPieceMove(p, 0, 2);
    expect(p[0]).toBe(2);
    expect(p[2]).toBe(0);

    // Swap piece 2 into slot 2 -> puts piece 0 into slot 0
    p = applyPieceMove(p, 2, 2);
    expect(p[0]).toBe(0);
    expect(p[2]).toBe(2);
    expect(countCorrectPieces(3, p)).toBe(2);

    // Complete all pieces
    const solved = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    expect(isPuzzleSolved(3, solved)).toBe(true);
  });
});
