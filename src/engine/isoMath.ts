import { GRID_SIZE, OBJECT_CATALOG } from '../data/catalog';
import type { ObjectType, RoomObject } from '../types/room';

export const LOGICAL_W = 286;
export const LOGICAL_H = 238;

export const TILE_W = 32;
export const TILE_H = 16;
export const HALF_W = TILE_W / 2; // 16
export const HALF_H = TILE_H / 2; // 8

export const ORIGIN_X = 143;
export const ORIGIN_Y = 94;
export const WALL_HEIGHT_PX = 76;

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Converts isometric grid coords (gx, gy, gz in tile units) to logical pixel coords.
 * Returns the top vertex of tile (gx, gy).
 */
export function isoToScreen(gx: number, gy: number, gz = 0): Point2D {
  return {
    x: ORIGIN_X + (gx - gy) * HALF_W,
    y: ORIGIN_Y + (gx + gy) * HALF_H - gz * TILE_H,
  };
}

/**
 * Converts logical canvas pixel coords to fractional isometric floor tile coords.
 */
export function screenToIsoFloor(sx: number, sy: number): Point2D {
  const dx = sx - ORIGIN_X;
  const dy = sy - ORIGIN_Y;
  const gx = (dx / HALF_W + dy / HALF_H) / 2;
  const gy = (dy / HALF_H - dx / HALF_W) / 2;
  return { x: gx, y: gy };
}

/**
 * Computes the effective grid footprint of a floor object considering rotation.
 */
export function getFootprint(type: ObjectType, rotation: number): { w: number; d: number } {
  const meta = OBJECT_CATALOG[type];
  if (meta.kind === 'wall') {
    return { w: meta.width, d: 1 };
  }
  const rot = rotation % 2;
  return rot === 1 ? { w: meta.depth, d: meta.width } : { w: meta.width, d: meta.depth };
}

/**
 * Clamps a floor object's (x, y) so its full footprint stays inside the 8x8 floor grid.
 */
export function clampFloorPosition(type: ObjectType, rotation: number, x: number, y: number): { x: number; y: number } {
  const { w, d } = getFootprint(type, rotation);
  return {
    x: Math.max(0, Math.min(GRID_SIZE - w, Math.round(x))),
    y: Math.max(0, Math.min(GRID_SIZE - d, Math.round(y))),
  };
}

/**
 * Clamps a wall object's position along left wall (rotation=0) or right wall (rotation=1).
 */
export function clampWallPosition(type: ObjectType, pos: number): number {
  const meta = OBJECT_CATALOG[type];
  return Math.max(0, Math.min(GRID_SIZE - meta.width, Math.round(pos)));
}

/**
 * Maps a logical canvas coordinate to either left wall (rotation=0) or right wall (rotation=1)
 * and tile index along that wall.
 */
export function screenToWallSlot(sx: number, sy: number, type: ObjectType): { x: number; rotation: 0 | 1 } {
  const meta = OBJECT_CATALOG[type];
  if (sx < ORIGIN_X) {
    // Left wall runs along +Y (from corner (0,0) down-left to (0,8))
    // Along left wall: screenX = ORIGIN_X - pos * HALF_W => pos = (ORIGIN_X - sx) / HALF_W
    const rawPos = (ORIGIN_X - sx) / HALF_W - meta.width / 2;
    return { x: clampWallPosition(type, rawPos), rotation: 0 };
  }
  // Right wall runs along +X (from corner (0,0) down-right to (8,0))
  const rawPos = (sx - ORIGIN_X) / HALF_W - meta.width / 2;
  void sy;
  return { x: clampWallPosition(type, rawPos), rotation: 1 };
}

/**
 * Checks if placing a floor object at (x, y, rotation) collides with any existing non-flat floor object.
 * Flat floor objects (like rugs) never collide with furniture, and furniture never collides with rugs.
 */
export function hasFloorCollision(
  objects: RoomObject[],
  candidateType: ObjectType,
  x: number,
  y: number,
  rotation: number,
  ignoreObjectId?: string
): boolean {
  const meta = OBJECT_CATALOG[candidateType];
  if (meta.kind === 'wall' || meta.isFlatFloor) return false;

  const fpA = getFootprint(candidateType, rotation);

  for (const obj of objects) {
    if (obj.id === ignoreObjectId) continue;
    const otherMeta = OBJECT_CATALOG[obj.type];
    if (otherMeta.kind === 'wall' || otherMeta.isFlatFloor) continue;

    const fpB = getFootprint(obj.type, obj.rotation);
    const overlapX = x < obj.x + fpB.w && x + fpA.w > obj.x;
    const overlapY = y < obj.y + fpB.d && y + fpA.d > obj.y;
    if (overlapX && overlapY) return true;
  }

  return false;
}

/**
 * Checks if placing a wall object overlaps another wall object on the same wall.
 */
export function hasWallCollision(
  objects: RoomObject[],
  candidateType: ObjectType,
  x: number,
  rotation: number,
  ignoreObjectId?: string
): boolean {
  const meta = OBJECT_CATALOG[candidateType];
  if (meta.kind !== 'wall') return false;
  const wallSide = rotation % 2;

  for (const obj of objects) {
    if (obj.id === ignoreObjectId) continue;
    const otherMeta = OBJECT_CATALOG[obj.type];
    if (otherMeta.kind !== 'wall') continue;
    if (obj.rotation % 2 !== wallSide) continue;

    const overlap = x < obj.x + otherMeta.width && x + meta.width > obj.x;
    if (overlap) return true;
  }

  return false;
}

/**
 * Sorts objects back-to-front for crisp isometric painter's algorithm rendering.
 */
export function sortObjectsForRender(objects: RoomObject[]): RoomObject[] {
  return [...objects].sort((a, b) => {
    const metaA = OBJECT_CATALOG[a.type];
    const metaB = OBJECT_CATALOG[b.type];

    // 1. Flat floor items (rugs) first, then wall items, then 3D floor furniture
    const rank = (m: typeof metaA) => (m.isFlatFloor ? 0 : m.kind === 'wall' ? 1 : 2);
    const rA = rank(metaA);
    const rB = rank(metaB);
    if (rA !== rB) return rA - rB;

    if (metaA.kind === 'wall' && metaB.kind === 'wall') {
      return a.x - b.x || a.z_index - b.z_index;
    }

    const fpA = getFootprint(a.type, a.rotation);
    const fpB = getFootprint(b.type, b.rotation);
    const depthA = a.x + fpA.w / 2 + (a.y + fpA.d / 2);
    const depthB = b.x + fpB.w / 2 + (b.y + fpB.d / 2);
    if (Math.abs(depthA - depthB) > 0.01) return depthA - depthB;

    return a.z_index - b.z_index;
  });
}
