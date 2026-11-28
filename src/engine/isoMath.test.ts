import { describe, expect, it } from 'vitest';
import {
  clampFloorPosition,
  clampWallPosition,
  getFootprint,
  hasFloorCollision,
  hasWallCollision,
  isoToScreen,
  screenToIsoFloor,
  sortObjectsForRender,
} from './isoMath';
import type { RoomObject } from '../types/room';

describe('isoMath', () => {
  it('round-trips floor coordinates cleanly', () => {
    const pt = isoToScreen(3, 5);
    const back = screenToIsoFloor(pt.x, pt.y);
    expect(back.x).toBeCloseTo(3, 5);
    expect(back.y).toBeCloseTo(5, 5);
  });

  it('swaps width and depth on rotation', () => {
    expect(getFootprint('bed', 0)).toEqual({ w: 2, d: 3 });
    expect(getFootprint('bed', 1)).toEqual({ w: 3, d: 2 });
  });

  it('clamps floor and wall positions inside the 8x8 room bounds', () => {
    expect(clampFloorPosition('bed', 0, 7, 7)).toEqual({ x: 6, y: 5 });
    expect(clampFloorPosition('plant', 0, -3, 12)).toEqual({ x: 0, y: 7 });
    expect(clampWallPosition('window', 7)).toBe(6);
  });

  it('allows furniture on top of a flat rug without collision', () => {
    const objects: RoomObject[] = [
      { id: 'r1', room_code: 'test1234', type: 'rug', x: 2, y: 2, rotation: 0, z_index: 0, placed_by: 'a' },
      { id: 'd1', room_code: 'test1234', type: 'desk', x: 0, y: 0, rotation: 0, z_index: 2, placed_by: 'a' },
    ];
    expect(hasFloorCollision(objects, 'cat', 3, 3, 0)).toBe(false);
    expect(hasFloorCollision(objects, 'plant', 0, 0, 0)).toBe(true);
    expect(hasFloorCollision(objects, 'plant', 0, 0, 0, 'd1')).toBe(false);
  });

  it('detects collisions on the same wall only', () => {
    const objects: RoomObject[] = [
      { id: 'w1', room_code: 'test1234', type: 'window', x: 2, y: 0, rotation: 0, z_index: 1, placed_by: 'a' },
    ];
    expect(hasWallCollision(objects, 'wall_clock', 3, 0)).toBe(true);
    expect(hasWallCollision(objects, 'wall_clock', 3, 1)).toBe(false);
    expect(hasWallCollision(objects, 'wall_clock', 4, 0)).toBe(false);
  });

  it('sorts flat rugs before wall items and 3D furniture', () => {
    const objects: RoomObject[] = [
      { id: 'c1', room_code: 'test', type: 'cat', x: 4, y: 4, rotation: 0, z_index: 2, placed_by: 'a' },
      { id: 'w1', room_code: 'test', type: 'window', x: 2, y: 0, rotation: 0, z_index: 1, placed_by: 'a' },
      { id: 'r1', room_code: 'test', type: 'rug', x: 3, y: 3, rotation: 0, z_index: 0, placed_by: 'a' },
    ];
    expect(sortObjectsForRender(objects).map((o) => o.id)).toEqual(['r1', 'w1', 'c1']);
  });
});
