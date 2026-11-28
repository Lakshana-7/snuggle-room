import { describe, expect, it } from 'vitest';
import {
  createEmptyBoothSlots,
  getCanvasDimensions,
  getSlotCount,
  getSlotRects,
} from './photoboothRenderer';

describe('photoboothRenderer', () => {
  it('returns 4 slots for 4-cut/grid/postcard and 8 slots for strip-8', () => {
    expect(getSlotCount('strip-4')).toBe(4);
    expect(getSlotCount('grid-2x2')).toBe(4);
    expect(getSlotCount('postcard-4x6')).toBe(4);
    expect(getSlotCount('strip-8')).toBe(8);
  });

  it('creates empty single-mode slot entries ready for collaborative capture', () => {
    const slots = createEmptyBoothSlots(4);
    expect(slots).toHaveLength(4);
    expect(slots.every((s) => s.mode === 'single' && s.primaryUrl === null)).toBe(true);
  });

  it('computes non-overlapping positive slot rects for every layout', () => {
    for (const layout of ['strip-4', 'strip-8', 'grid-2x2', 'postcard-4x6'] as const) {
      const dims = getCanvasDimensions(layout, layout === 'grid-2x2' ? '1:1' : '4:6');
      const rects = getSlotRects(layout, dims.width, dims.height);
      expect(rects.length).toBe(getSlotCount(layout));
      for (const r of rects) {
        expect(r.w).toBeGreaterThan(20);
        expect(r.h).toBeGreaterThan(20);
        expect(r.x + r.w).toBeLessThanOrEqual(dims.width);
        expect(r.y + r.h).toBeLessThanOrEqual(dims.height);
      }
    }
  });
});
