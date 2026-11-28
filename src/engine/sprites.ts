import { GRID_SIZE, OBJECT_CATALOG } from '../data/catalog';
import { DEFAULT_ROOM_STYLE, shadeHex } from '../data/roomThemes';
import type { LightingMode, ObjectType, RoomObject, RoomStyleConfig } from '../types/room';
import {
  HALF_H,
  HALF_W,
  LOGICAL_H,
  LOGICAL_W,
  ORIGIN_X,
  ORIGIN_Y,
  WALL_HEIGHT_PX,
  getFootprint,
  isoToScreen,
} from './isoMath';
import { PALETTE } from './pixelPalette';

// Helper drawing primitives that snap strictly to integer pixels
function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function fillPoly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, stroke?: string) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/**
 * Draws an isometric 3D box anchored at grid (gx, gy, gz) with size (w, d, hPx).
 * Top face, left-facing side (+Y face), right-facing side (+X face).
 */
function drawIsoBox(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  gz: number,
  w: number,
  d: number,
  hPx: number,
  topColor: string,
  leftColor: string,
  rightColor: string,
  outline = PALETTE.outline
) {
  const topN = isoToScreen(gx, gy, gz);
  const topE = isoToScreen(gx + w, gy, gz);
  const topS = isoToScreen(gx + w, gy + d, gz);
  const topW = isoToScreen(gx, gy + d, gz);

  const tN: [number, number] = [topN.x, topN.y - hPx];
  const tE: [number, number] = [topE.x, topE.y - hPx];
  const tS: [number, number] = [topS.x, topS.y - hPx];
  const tW: [number, number] = [topW.x, topW.y - hPx];

  const bE: [number, number] = [topE.x, topE.y];
  const bS: [number, number] = [topS.x, topS.y];
  const bW: [number, number] = [topW.x, topW.y];

  // Left visible face (from W to S)
  fillPoly(ctx, [tW, tS, bS, bW], leftColor, outline);
  // Right visible face (from S to E)
  fillPoly(ctx, [tS, tE, bE, bS], rightColor, outline);
  // Top face
  fillPoly(ctx, [tN, tE, tS, tW], topColor, outline);
}

/**
 * Renders the cutaway room shell: two walls (warm peach & dusty pink), striped wood floor,
 * outer thickness slab, and cozy sunlight patches from window objects.
 */
export function drawRoomShell(
  ctx: CanvasRenderingContext2D,
  period: Exclude<LightingMode, 'auto'>,
  objects: RoomObject[],
  showGridOverlay: boolean,
  style: RoomStyleConfig = DEFAULT_ROOM_STYLE
) {
  // Flat background behind the room
  px(ctx, 0, 0, style.bgColor, LOGICAL_W, LOGICAL_H);

  const wallLeftColor = style.wallColor;
  const wallLeftShade = shadeHex(style.wallColor, -0.1);
  const wallRightColor = shadeHex(style.wallColor, -0.07);
  const wallRightShade = shadeHex(style.wallColor, -0.16);

  const floorLight = shadeHex(style.floorColor, 0.14);
  const floorMid = style.floorColor;
  const floorDark = shadeHex(style.floorColor, -0.12);
  const floorLine = shadeHex(style.floorColor, -0.25);
  const floorEdgeL = shadeHex(style.floorColor, -0.32);
  const floorEdgeR = shadeHex(style.floorColor, -0.44);

  const cTop = isoToScreen(0, 0, 0);
  const cRight = isoToScreen(GRID_SIZE, 0, 0);
  const cLeft = isoToScreen(0, GRID_SIZE, 0);
  const cBottom = isoToScreen(GRID_SIZE, GRID_SIZE, 0);

  const wallThick = 6;
  const floorThick = 9;

  // Left wall
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - WALL_HEIGHT_PX],
      [cTop.x, cTop.y],
      [cLeft.x, cLeft.y],
      [cLeft.x, cLeft.y - WALL_HEIGHT_PX],
    ],
    wallLeftColor,
    PALETTE.outline
  );

  // Wall pattern on left wall
  if (style.wallPattern === 'stripe') {
    for (let i = 1; i < GRID_SIZE * 2; i++) {
      const t = i / (GRID_SIZE * 2);
      const x = cTop.x + (cLeft.x - cTop.x) * t;
      const yTop = cTop.y - WALL_HEIGHT_PX + (cLeft.y - cTop.y) * t + 4;
      const yBot = cTop.y + (cLeft.y - cTop.y) * t - 7;
      if (i % 2 === 0) {
        px(ctx, x, yTop, wallLeftShade, 2, yBot - yTop);
      }
    }
  } else if (style.wallPattern === 'wainscot') {
    fillPoly(
      ctx,
      [
        [cTop.x, cTop.y - 26],
        [cTop.x, cTop.y],
        [cLeft.x, cLeft.y],
        [cLeft.x, cLeft.y - 26],
      ],
      PALETTE.wallTrim,
      PALETTE.outline
    );
  }

  // Right wall
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - WALL_HEIGHT_PX],
      [cRight.x, cRight.y - WALL_HEIGHT_PX],
      [cRight.x, cRight.y],
      [cTop.x, cTop.y],
    ],
    wallRightColor,
    PALETTE.outline
  );

  if (style.wallPattern === 'stripe') {
    for (let i = 1; i < GRID_SIZE * 2; i++) {
      const t = i / (GRID_SIZE * 2);
      const x = cTop.x + (cRight.x - cTop.x) * t;
      const yTop = cTop.y - WALL_HEIGHT_PX + (cRight.y - cTop.y) * t + 4;
      const yBot = cTop.y + (cRight.y - cTop.y) * t - 7;
      if (i % 2 === 0) {
        px(ctx, x, yTop, wallRightShade, 2, yBot - yTop);
      }
    }
  } else if (style.wallPattern === 'wainscot') {
    fillPoly(
      ctx,
      [
        [cTop.x, cTop.y - 26],
        [cRight.x, cRight.y - 26],
        [cRight.x, cRight.y],
        [cTop.x, cTop.y],
      ],
      PALETTE.wallTrimShade,
      PALETTE.outline
    );
  }

  // Cream baseboards on both walls
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - 7],
      [cTop.x, cTop.y],
      [cLeft.x, cLeft.y],
      [cLeft.x, cLeft.y - 7],
    ],
    PALETTE.wallTrim,
    PALETTE.outline
  );
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - 7],
      [cRight.x, cRight.y - 7],
      [cRight.x, cRight.y],
      [cTop.x, cTop.y],
    ],
    PALETTE.wallTrimShade,
    PALETTE.outline
  );

  // Cutaway wall top caps
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - WALL_HEIGHT_PX - wallThick],
      [cTop.x, cTop.y - WALL_HEIGHT_PX],
      [cLeft.x, cLeft.y - WALL_HEIGHT_PX],
      [cLeft.x - wallThick, cLeft.y - WALL_HEIGHT_PX - 3],
    ],
    PALETTE.wallTrim,
    PALETTE.outline
  );
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - WALL_HEIGHT_PX - wallThick],
      [cRight.x + wallThick, cRight.y - WALL_HEIGHT_PX - 3],
      [cRight.x, cRight.y - WALL_HEIGHT_PX],
      [cTop.x, cTop.y - WALL_HEIGHT_PX],
    ],
    PALETTE.wallTrimShade,
    PALETTE.outline
  );

  // Left outer wall edge
  fillPoly(
    ctx,
    [
      [cLeft.x - wallThick, cLeft.y - WALL_HEIGHT_PX - 3],
      [cLeft.x, cLeft.y - WALL_HEIGHT_PX],
      [cLeft.x, cLeft.y + floorThick],
      [cLeft.x - wallThick, cLeft.y + floorThick - 3],
    ],
    wallRightShade,
    PALETTE.outline
  );

  // Right outer wall edge
  fillPoly(
    ctx,
    [
      [cRight.x, cRight.y - WALL_HEIGHT_PX],
      [cRight.x + wallThick, cRight.y - WALL_HEIGHT_PX - 3],
      [cRight.x + wallThick, cRight.y + floorThick - 3],
      [cRight.x, cRight.y + floorThick],
    ],
    wallRightShade,
    PALETTE.outline
  );

  // Floor base diamond
  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y],
      [cRight.x, cRight.y],
      [cBottom.x, cBottom.y],
      [cLeft.x, cLeft.y],
    ],
    floorMid,
    PALETTE.outline
  );

  // Patterned floor tiles (striped wood, checkerboard tile, or tatami)
  for (let gx = 0; gx < GRID_SIZE; gx++) {
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      const pN = isoToScreen(gx, gy);
      const pE = isoToScreen(gx + 1, gy);
      const pS = isoToScreen(gx + 1, gy + 1);
      const pW = isoToScreen(gx, gy + 1);

      let tileColor = floorMid;
      if (style.floorPattern === 'checker-tile') {
        tileColor = (gx + gy) % 2 === 0 ? PALETTE.cream : floorMid;
      } else if (style.floorPattern === 'tatami') {
        tileColor = (Math.floor(gx / 2) + gy) % 2 === 0 ? floorLight : floorMid;
      } else {
        tileColor = (gx + gy) % 3 === 0 ? floorLight : gx % 2 === 0 ? floorMid : floorDark;
      }

      fillPoly(
        ctx,
        [
          [pN.x, pN.y],
          [pE.x, pE.y],
          [pS.x, pS.y],
          [pW.x, pW.y],
        ],
        tileColor
      );

      // Subtle floor seam lines
      ctx.strokeStyle = style.floorPattern === 'tatami' ? PALETTE.outlineSoft : floorLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(pN.x), Math.round(pN.y));
      ctx.lineTo(Math.round(pE.x), Math.round(pE.y));
      if (style.floorPattern === 'checker-tile' || (style.floorPattern === 'tatami' && gx % 2 === 0)) {
        ctx.moveTo(Math.round(pN.x), Math.round(pN.y));
        ctx.lineTo(Math.round(pW.x), Math.round(pW.y));
      }
      ctx.stroke();

      if (showGridOverlay) {
        ctx.strokeStyle = 'rgba(61, 38, 28, 0.22)';
        ctx.beginPath();
        ctx.moveTo(Math.round(pN.x), Math.round(pN.y));
        ctx.lineTo(Math.round(pE.x), Math.round(pE.y));
        ctx.lineTo(Math.round(pS.x), Math.round(pS.y));
        ctx.lineTo(Math.round(pW.x), Math.round(pW.y));
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  // Floor front cutaway thickness
  fillPoly(
    ctx,
    [
      [cLeft.x, cLeft.y],
      [cBottom.x, cBottom.y],
      [cBottom.x, cBottom.y + floorThick],
      [cLeft.x, cLeft.y + floorThick],
    ],
    floorEdgeL,
    PALETTE.outline
  );
  fillPoly(
    ctx,
    [
      [cBottom.x, cBottom.y],
      [cRight.x, cRight.y],
      [cRight.x, cRight.y + floorThick],
      [cBottom.x, cBottom.y + floorThick],
    ],
    floorEdgeR,
    PALETTE.outline
  );

  // Soft sunlight patches on the floor cast from any placed windows!
  if (period !== 'night') {
    const windows = objects.filter((o) => o.type === 'window');
    for (const win of windows) {
      const sunAlpha = period === 'golden' ? 0.3 : 0.22;
      const sunColor = period === 'golden' ? `rgba(255, 212, 138, ${sunAlpha})` : `rgba(255, 246, 206, ${sunAlpha})`;
      if (win.rotation % 2 === 0) {
        // Left wall window casts sunbeam toward +X onto the floor
        const a = isoToScreen(0.4, win.x + 0.15);
        const b = isoToScreen(0.4, win.x + 1.85);
        const c = isoToScreen(3.8, win.x + 2.4);
        const d = isoToScreen(3.8, win.x + 0.65);
        fillPoly(ctx, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], sunColor);
      } else {
        // Right wall window casts sunbeam toward +Y
        const a = isoToScreen(win.x + 0.15, 0.4);
        const b = isoToScreen(win.x + 1.85, 0.4);
        const c = isoToScreen(win.x + 2.4, 3.8);
        const d = isoToScreen(win.x + 0.65, 3.8);
        fillPoly(ctx, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], sunColor);
      }
    }
  }
}

/**
 * Highlights a floor footprint or wall slot during decorate mode.
 */
export function drawPlacementHighlight(
  ctx: CanvasRenderingContext2D,
  type: ObjectType,
  x: number,
  y: number,
  rotation: number,
  valid: boolean
) {
  const meta = OBJECT_CATALOG[type];
  const fill = valid ? 'rgba(123, 141, 88, 0.42)' : 'rgba(206, 94, 80, 0.48)';
  const stroke = valid ? '#4E622E' : '#8A2B22';

  if (meta.kind === 'wall') {
    if (rotation % 2 === 0) {
      const p0 = isoToScreen(0, x);
      const p1 = isoToScreen(0, x + meta.width);
      fillPoly(
        ctx,
        [
          [p0.x, p0.y - 54],
          [p0.x, p0.y - 12],
          [p1.x, p1.y - 12],
          [p1.x, p1.y - 54],
        ],
        fill,
        stroke
      );
    } else {
      const p0 = isoToScreen(x, 0);
      const p1 = isoToScreen(x + meta.width, 0);
      fillPoly(
        ctx,
        [
          [p0.x, p0.y - 54],
          [p1.x, p1.y - 54],
          [p1.x, p1.y - 12],
          [p0.x, p0.y - 12],
        ],
        fill,
        stroke
      );
    }
    return;
  }

  const { w, d } = getFootprint(type, rotation);
  const pN = isoToScreen(x, y);
  const pE = isoToScreen(x + w, y);
  const pS = isoToScreen(x + w, y + d);
  const pW = isoToScreen(x, y + d);
  fillPoly(
    ctx,
    [
      [pN.x, pN.y],
      [pE.x, pE.y],
      [pS.x, pS.y],
      [pW.x, pW.y],
    ],
    fill,
    stroke
  );
}

// --- Individual Hand-Crafted Isometric Pixel Sprites ---

function drawBed(ctx: CanvasRenderingContext2D, obj: RoomObject, style: RoomStyleConfig) {
  const rot = obj.rotation % 2;
  const { w, d } = getFootprint('bed', rot);
  const bedMid = style.bedColor;
  const bedLight = shadeHex(style.bedColor, 0.16);
  const bedDark = shadeHex(style.bedColor, -0.18);
  const accentShade = shadeHex(style.accentColor, -0.18);

  // Wooden bed frame
  drawIsoBox(ctx, obj.x, obj.y, 0, w, d, 7, PALETTE.oakMid, PALETTE.oakDark, PALETTE.oakMid);

  // Cream mattress base
  drawIsoBox(
    ctx,
    obj.x + 0.08,
    obj.y + 0.08,
    0.4,
    w - 0.16,
    d - 0.16,
    6,
    PALETTE.cream,
    PALETTE.creamShade,
    PALETTE.cream
  );

  // Styled duvet covering 2/3 of the bed
  if (rot === 0) {
    drawIsoBox(
      ctx,
      obj.x + 0.06,
      obj.y + 0.9,
      0.45,
      w - 0.12,
      d - 0.98,
      7,
      bedMid,
      bedDark,
      bedLight
    );
    // Headboard at y=obj.y
    drawIsoBox(ctx, obj.x, obj.y, 0.45, w, 0.22, 16, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);
    // Two cozy pillows
    drawIsoBox(ctx, obj.x + 0.2, obj.y + 0.28, 0.85, 0.7, 0.45, 4, PALETTE.cream, PALETTE.creamShade, PALETTE.cream);
    drawIsoBox(ctx, obj.x + 1.05, obj.y + 0.28, 0.85, 0.7, 0.45, 4, style.accentColor, accentShade, style.accentColor);
  } else {
    drawIsoBox(
      ctx,
      obj.x + 0.9,
      obj.y + 0.06,
      0.45,
      w - 0.98,
      d - 0.12,
      7,
      bedMid,
      bedLight,
      bedDark
    );
    // Headboard at x=obj.x
    drawIsoBox(ctx, obj.x, obj.y, 0.45, 0.22, d, 16, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);
    // Pillows
    drawIsoBox(ctx, obj.x + 0.28, obj.y + 0.2, 0.85, 0.45, 0.7, 4, PALETTE.cream, PALETTE.creamShade, PALETTE.cream);
    drawIsoBox(ctx, obj.x + 0.28, obj.y + 1.05, 0.85, 0.45, 0.7, 4, style.accentColor, accentShade, style.accentColor);
  }
}

function drawRug(ctx: CanvasRenderingContext2D, obj: RoomObject, style: RoomStyleConfig) {
  const { w, d } = getFootprint('rug', obj.rotation);
  const pN = isoToScreen(obj.x + 0.15, obj.y + 0.15);
  const pE = isoToScreen(obj.x + w - 0.15, obj.y + 0.15);
  const pS = isoToScreen(obj.x + w - 0.15, obj.y + d - 0.15);
  const pW = isoToScreen(obj.x + 0.15, obj.y + d - 0.15);

  fillPoly(ctx, [[pN.x, pN.y], [pE.x, pE.y], [pS.x, pS.y], [pW.x, pW.y]], PALETTE.cream, PALETTE.outline);

  // Inner accent border
  const iN = isoToScreen(obj.x + 0.45, obj.y + 0.45);
  const iE = isoToScreen(obj.x + w - 0.45, obj.y + 0.45);
  const iS = isoToScreen(obj.x + w - 0.45, obj.y + d - 0.45);
  const iW = isoToScreen(obj.x + 0.45, obj.y + d - 0.45);
  fillPoly(ctx, [[iN.x, iN.y], [iE.x, iE.y], [iS.x, iS.y], [iW.x, iW.y]], style.accentColor, PALETTE.outlineSoft);

  // Center motif
  const mN = isoToScreen(obj.x + 0.9, obj.y + 0.9);
  const mE = isoToScreen(obj.x + w - 0.9, obj.y + 0.9);
  const mS = isoToScreen(obj.x + w - 0.9, obj.y + d - 0.9);
  const mW = isoToScreen(obj.x + 0.9, obj.y + d - 0.9);
  fillPoly(ctx, [[mN.x, mN.y], [mE.x, mE.y], [mS.x, mS.y], [mW.x, mW.y]], shadeHex(style.bedColor, 0.16));

  // Low wooden tea table + two cozy cushions in the center of the rug
  drawIsoBox(ctx, obj.x + 0.28, obj.y + 1.1, 0, 0.58, 0.58, 3, style.accentColor, shadeHex(style.accentColor, -0.2), style.accentColor);
  drawIsoBox(ctx, obj.x + 2.05, obj.y + 1.25, 0, 0.58, 0.58, 3, style.bedColor, shadeHex(style.bedColor, -0.2), shadeHex(style.bedColor, 0.14));
  drawIsoBox(ctx, obj.x + 1.05, obj.y + 1.05, 0, 0.9, 0.9, 6, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);
  // Tiny mug on the tea table
  const mugPt = isoToScreen(obj.x + 1.45, obj.y + 1.45, 0.45);
  px(ctx, mugPt.x - 2, mugPt.y - 4, PALETTE.outline, 5, 5);
  px(ctx, mugPt.x - 1, mugPt.y - 3, PALETTE.cream, 3, 3);
}

function drawDesk(ctx: CanvasRenderingContext2D, obj: RoomObject, period: Exclude<LightingMode, 'auto'>) {
  const rot = obj.rotation % 2;
  const { w, d } = getFootprint('desk', rot);

  // Desk legs + tabletop
  drawIsoBox(ctx, obj.x + 0.08, obj.y + 0.08, 0, 0.18, 0.18, 12, PALETTE.oakDark, PALETTE.oakDark, PALETTE.oakDark);
  drawIsoBox(ctx, obj.x + w - 0.26, obj.y + 0.08, 0, 0.18, 0.18, 12, PALETTE.oakDark, PALETTE.oakDark, PALETTE.oakDark);
  drawIsoBox(ctx, obj.x + 0.08, obj.y + d - 0.26, 0, 0.18, 0.18, 12, PALETTE.oakDark, PALETTE.oakDark, PALETTE.oakDark);
  drawIsoBox(ctx, obj.x + w - 0.26, obj.y + d - 0.26, 0, 0.18, 0.18, 12, PALETTE.oakDark, PALETTE.oakDark, PALETTE.oakDark);

  drawIsoBox(ctx, obj.x, obj.y, 0.75, w, d, 4, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);

  // Cozy desk lamp + stationery / letter box on desk
  const lampPt = isoToScreen(obj.x + 0.4, obj.y + 0.4, 1.05);
  px(ctx, lampPt.x - 2, lampPt.y - 8, PALETTE.outline, 5, 8);
  px(ctx, lampPt.x - 1, lampPt.y - 7, PALETTE.oliveMid, 3, 3);
  px(ctx, lampPt.x, lampPt.y - 4, PALETTE.oakDark, 1, 3);
  if (period === 'night' || period === 'golden') {
    ctx.fillStyle = 'rgba(255, 224, 130, 0.26)';
    ctx.beginPath();
    ctx.arc(lampPt.x, lampPt.y - 4, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Little envelope / letter stack
  const envPt = isoToScreen(obj.x + w * 0.65, obj.y + d * 0.55, 1.02);
  px(ctx, envPt.x - 4, envPt.y - 3, PALETTE.outline, 8, 5);
  px(ctx, envPt.x - 3, envPt.y - 2, PALETTE.cream, 6, 3);
  px(ctx, envPt.x - 1, envPt.y - 1, PALETTE.terracotta, 2, 1);

  // Stool/chair tucked in front
  const chairX = rot === 0 ? obj.x + 0.65 : obj.x + 0.35;
  const chairY = rot === 0 ? obj.y + 0.65 : obj.y + 0.65;
  drawIsoBox(ctx, chairX, chairY, 0, 0.55, 0.55, 7, PALETTE.oliveMid, PALETTE.oliveDark, PALETTE.oliveLight);
}

function drawBookshelf(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  const rot = obj.rotation % 2;
  const { w, d } = getFootprint('bookshelf', rot);
  drawIsoBox(ctx, obj.x, obj.y, 0, w, d, 30, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);

  // Isometric shelf recesses + colorful books aligned to the visible front face
  const bookColors = [PALETTE.oliveMid, PALETTE.peachAccent, PALETTE.cream, PALETTE.terracotta, PALETTE.oliveLight];

  if (rot === 0) {
    // Front face runs along +X at y = obj.y + d
    const leftEdge = isoToScreen(obj.x + 0.2, obj.y + d, 0);
    const rightEdge = isoToScreen(obj.x + w - 0.2, obj.y + d, 0);
    for (let row = 0; row < 3; row++) {
      const zOff = 6 + row * 8;
      fillPoly(
        ctx,
        [
          [leftEdge.x, leftEdge.y - zOff - 5],
          [rightEdge.x, rightEdge.y - zOff - 5],
          [rightEdge.x, rightEdge.y - zOff],
          [leftEdge.x, leftEdge.y - zOff],
        ],
        PALETTE.outline
      );
      for (let b = 0; b < 5; b++) {
        const t0 = b / 5 + 0.02;
        const t1 = (b + 1) / 5 - 0.02;
        const bx0 = leftEdge.x + (rightEdge.x - leftEdge.x) * t0;
        const by0 = leftEdge.y + (rightEdge.y - leftEdge.y) * t0;
        const bx1 = leftEdge.x + (rightEdge.x - leftEdge.x) * t1;
        const by1 = leftEdge.y + (rightEdge.y - leftEdge.y) * t1;
        fillPoly(
          ctx,
          [
            [bx0, by0 - zOff - 4],
            [bx1, by1 - zOff - 4],
            [bx1, by1 - zOff - 1],
            [bx0, by0 - zOff - 1],
          ],
          bookColors[(row + b) % bookColors.length]
        );
      }
    }
  } else {
    // Front face runs along +Y at x = obj.x + w
    const topEdge = isoToScreen(obj.x + w, obj.y + 0.2, 0);
    const botEdge = isoToScreen(obj.x + w, obj.y + d - 0.2, 0);
    for (let row = 0; row < 3; row++) {
      const zOff = 6 + row * 8;
      fillPoly(
        ctx,
        [
          [botEdge.x, botEdge.y - zOff - 5],
          [topEdge.x, topEdge.y - zOff - 5],
          [topEdge.x, topEdge.y - zOff],
          [botEdge.x, botEdge.y - zOff],
        ],
        PALETTE.outline
      );
      for (let b = 0; b < 5; b++) {
        const t0 = b / 5 + 0.02;
        const t1 = (b + 1) / 5 - 0.02;
        const bx0 = botEdge.x + (topEdge.x - botEdge.x) * t0;
        const by0 = botEdge.y + (topEdge.y - botEdge.y) * t0;
        const bx1 = botEdge.x + (topEdge.x - botEdge.x) * t1;
        const by1 = botEdge.y + (topEdge.y - botEdge.y) * t1;
        fillPoly(
          ctx,
          [
            [bx0, by0 - zOff - 4],
            [bx1, by1 - zOff - 4],
            [bx1, by1 - zOff - 1],
            [bx0, by0 - zOff - 1],
          ],
          bookColors[(row + b) % bookColors.length]
        );
      }
    }
  }
}

function drawPlant(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  const center = isoToScreen(obj.x + 0.5, obj.y + 0.5, 0);
  // Terracotta pot
  drawIsoBox(ctx, obj.x + 0.25, obj.y + 0.25, 0, 0.5, 0.5, 8, PALETTE.oakDark, PALETTE.terracotta, '#B8644D');
  // Rim
  px(ctx, center.x - 6, center.y - 11, PALETTE.outline, 12, 3);
  px(ctx, center.x - 5, center.y - 10, PALETTE.terracotta, 10, 2);

  // Pixel leaves cluster
  const leaves: [number, number, number, number, string][] = [
    [-7, -18, 6, 6, PALETTE.leafDark],
    [1, -20, 6, 7, PALETTE.leafMid],
    [-4, -24, 7, 7, PALETTE.leafLight],
    [-9, -15, 5, 4, PALETTE.leafMid],
    [4, -15, 5, 4, PALETTE.leafDark],
  ];
  for (const [lx, ly, lw, lh] of leaves) {
    px(ctx, center.x + lx - 1, center.y + ly - 1, PALETTE.outline, lw + 2, lh + 2);
  }
  for (const [lx, ly, lw, lh, col] of leaves) {
    px(ctx, center.x + lx, center.y + ly, col, lw, lh);
  }
}

function drawCat(
  ctx: CanvasRenderingContext2D,
  obj: RoomObject,
  animTick: number,
  catPurrUntil: number
) {
  const c = isoToScreen(obj.x + 0.5, obj.y + 0.5, 0);
  const blink = animTick % 18 === 0;
  const tailSwing = Math.floor(animTick / 4) % 2 === 0;

  // Soft shadow
  ctx.fillStyle = 'rgba(61, 38, 28, 0.22)';
  ctx.fillRect(Math.round(c.x - 6), Math.round(c.y - 1), 12, 4);

  // Curled tail
  const tx = obj.rotation % 2 === 0 ? c.x + 5 : c.x - 8;
  px(ctx, tx, c.y - (tailSwing ? 6 : 4), PALETTE.outline, 4, 3);
  px(ctx, tx + 1, c.y - (tailSwing ? 5 : 3), PALETTE.catBlack, 2, 2);

  // Body
  px(ctx, c.x - 5, c.y - 8, PALETTE.outline, 10, 8);
  px(ctx, c.x - 4, c.y - 7, PALETTE.catBlack, 8, 6);
  px(ctx, c.x - 3, c.y - 6, PALETTE.catHighlight, 3, 2);

  // Head + pointy ears
  px(ctx, c.x - 4, c.y - 14, PALETTE.outline, 9, 7);
  px(ctx, c.x - 4, c.y - 16, PALETTE.outline, 3, 2);
  px(ctx, c.x + 2, c.y - 16, PALETTE.outline, 3, 2);
  px(ctx, c.x - 3, c.y - 13, PALETTE.catBlack, 7, 5);
  px(ctx, c.x - 3, c.y - 15, PALETTE.catEar, 1, 2);
  px(ctx, c.x + 3, c.y - 15, PALETTE.catEar, 1, 2);

  // Collar
  px(ctx, c.x - 3, c.y - 8, PALETTE.terracotta, 7, 1);

  // Eyes (gold or blinking)
  if (!blink) {
    px(ctx, c.x - 2, c.y - 12, PALETTE.catEye, 2, 2);
    px(ctx, c.x + 1, c.y - 12, PALETTE.catEye, 2, 2);
  } else {
    px(ctx, c.x - 2, c.y - 11, PALETTE.catEye, 2, 1);
    px(ctx, c.x + 1, c.y - 11, PALETTE.catEye, 2, 1);
  }

  // Cute floating heart if recently petted!
  if (Date.now() < catPurrUntil) {
    const floatY = c.y - 24 - (animTick % 4);
    px(ctx, c.x - 3, floatY, PALETTE.terracotta, 2, 2);
    px(ctx, c.x + 1, floatY, PALETTE.terracotta, 2, 2);
    px(ctx, c.x - 2, floatY + 1, PALETTE.terracotta, 4, 2);
    px(ctx, c.x - 1, floatY + 3, PALETTE.terracotta, 2, 1);
  }
}

function drawTv(ctx: CanvasRenderingContext2D, obj: RoomObject, animTick: number) {
  // Small retro TV / photobooth corner on a low wooden stand
  drawIsoBox(ctx, obj.x + 0.15, obj.y + 0.15, 0, 0.7, 0.7, 6, PALETTE.oakMid, PALETTE.oakDark, PALETTE.oakMid);
  drawIsoBox(ctx, obj.x + 0.18, obj.y + 0.18, 0.38, 0.64, 0.64, 11, PALETTE.creamShade, PALETTE.terracotta, PALETTE.peachAccent);

  const c = isoToScreen(obj.x + 0.5, obj.y + 0.5, 0.5);
  const screenCol = animTick % 12 < 6 ? PALETTE.tvScreen : PALETTE.tvScreenGlow;
  px(ctx, c.x - 6, c.y - 10, PALETTE.outline, 10, 7);
  px(ctx, c.x - 5, c.y - 9, screenCol, 8, 5);
  // Antenna V
  px(ctx, c.x - 3, c.y - 18, PALETTE.outline, 1, 4);
  px(ctx, c.x + 2, c.y - 18, PALETTE.outline, 1, 4);
}

function drawLaptop(ctx: CanvasRenderingContext2D, obj: RoomObject, animTick: number) {
  // Cozy low beanbag / side table + open pastel laptop for group calls
  drawIsoBox(ctx, obj.x + 0.12, obj.y + 0.12, 0, 0.76, 0.76, 6, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);
  // Laptop base
  drawIsoBox(ctx, obj.x + 0.25, obj.y + 0.28, 0.38, 0.5, 0.45, 2, PALETTE.cream, PALETTE.creamShade, PALETTE.cream);
  // Open screen lid
  const c = isoToScreen(obj.x + 0.5, obj.y + 0.45, 0.52);
  px(ctx, c.x - 6, c.y - 11, PALETTE.outline, 12, 9);
  px(ctx, c.x - 5, c.y - 10, animTick % 8 < 4 ? PALETTE.skyDay : '#C5E3EA', 10, 7);
  // Tiny dual-friend video tiles on screen
  px(ctx, c.x - 4, c.y - 9, PALETTE.peachAccent, 4, 4);
  px(ctx, c.x + 1, c.y - 9, PALETTE.oliveLight, 4, 4);
  px(ctx, c.x, c.y - 11, PALETTE.terracotta, 1, 1);
}

function drawEasel(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  const c = isoToScreen(obj.x + 0.5, obj.y + 0.5, 0);
  // Wooden legs
  px(ctx, c.x - 6, c.y - 14, PALETTE.outline, 2, 14);
  px(ctx, c.x + 4, c.y - 14, PALETTE.outline, 2, 14);
  px(ctx, c.x - 1, c.y - 26, PALETTE.oakDark, 2, 24);
  // Canvas board with tiny landscape painting
  px(ctx, c.x - 8, c.y - 24, PALETTE.outline, 16, 13);
  px(ctx, c.x - 7, c.y - 23, PALETTE.cream, 14, 11);
  px(ctx, c.x - 6, c.y - 22, PALETTE.skyDay, 12, 5);
  px(ctx, c.x - 6, c.y - 17, PALETTE.oliveMid, 12, 4);
  px(ctx, c.x + 2, c.y - 21, PALETTE.starGold, 2, 2);
}

function drawPuzzleTable(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  // Low oak coffee/puzzle table with colorful interlocking puzzle tiles on top
  drawIsoBox(ctx, obj.x + 0.1, obj.y + 0.1, 0, 0.8, 0.8, 7, PALETTE.oakLight, PALETTE.oakDark, PALETTE.oakMid);
  const top = isoToScreen(obj.x + 0.5, obj.y + 0.5, 0.44);
  // Puzzle board mat
  px(ctx, top.x - 7, top.y - 4, PALETTE.outline, 14, 8);
  px(ctx, top.x - 6, top.y - 3, PALETTE.cream, 12, 6);
  // Little colorful puzzle pieces
  px(ctx, top.x - 5, top.y - 2, PALETTE.oliveMid, 4, 2);
  px(ctx, top.x, top.y - 2, PALETTE.peachAccent, 4, 2);
  px(ctx, top.x - 4, top.y + 1, PALETTE.skyDay, 4, 2);
  px(ctx, top.x + 1, top.y + 1, PALETTE.starGold, 3, 2);
}

// --- Wall Items ---

function drawWindow(
  ctx: CanvasRenderingContext2D,
  obj: RoomObject,
  period: Exclude<LightingMode, 'auto'>
) {
  const skyCol =
    period === 'night' ? PALETTE.skyNight : period === 'golden' ? PALETTE.skyGolden : PALETTE.skyDay;
  const isLeft = obj.rotation % 2 === 0;

  if (isLeft) {
    const p0 = isoToScreen(0, obj.x + 0.25);
    const p1 = isoToScreen(0, obj.x + 1.75);
    fillPoly(
      ctx,
      [
        [p0.x, p0.y - 54],
        [p0.x, p0.y - 20],
        [p1.x, p1.y - 20],
        [p1.x, p1.y - 54],
      ],
      PALETTE.wallTrim,
      PALETTE.outline
    );
    fillPoly(
      ctx,
      [
        [p0.x - 3, p0.y - 50],
        [p0.x - 3, p0.y - 23],
        [p1.x + 3, p1.y - 23],
        [p1.x + 3, p1.y - 50],
      ],
      skyCol,
      PALETTE.outline
    );
    if (period === 'night') {
      px(ctx, (p0.x + p1.x) / 2 - 2, (p0.y + p1.y) / 2 - 42, PALETTE.starGold, 2, 2);
      px(ctx, (p0.x + p1.x) / 2 + 4, (p0.y + p1.y) / 2 - 36, PALETTE.starGold, 1, 1);
    }
    // Window crossbars
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    ctx.strokeStyle = PALETTE.wallTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.round(midX), Math.round(midY - 50));
    ctx.lineTo(Math.round(midX), Math.round(midY - 23));
    ctx.moveTo(Math.round(p0.x - 2), Math.round(p0.y - 36));
    ctx.lineTo(Math.round(p1.x + 2), Math.round(p1.y - 36));
    ctx.stroke();
  } else {
    const p0 = isoToScreen(obj.x + 0.25, 0);
    const p1 = isoToScreen(obj.x + 1.75, 0);
    fillPoly(
      ctx,
      [
        [p0.x, p0.y - 54],
        [p1.x, p1.y - 54],
        [p1.x, p1.y - 20],
        [p0.x, p0.y - 20],
      ],
      PALETTE.wallTrimShade,
      PALETTE.outline
    );
    fillPoly(
      ctx,
      [
        [p0.x + 3, p0.y - 50],
        [p1.x - 3, p1.y - 50],
        [p1.x - 3, p1.y - 23],
        [p0.x + 3, p0.y - 23],
      ],
      skyCol,
      PALETTE.outline
    );
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    ctx.strokeStyle = PALETTE.wallTrimShade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.round(midX), Math.round(midY - 50));
    ctx.lineTo(Math.round(midX), Math.round(midY - 23));
    ctx.moveTo(Math.round(p0.x + 2), Math.round(p0.y - 36));
    ctx.lineTo(Math.round(p1.x - 2), Math.round(p1.y - 36));
    ctx.stroke();
  }
}

function drawWallShelf(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  const isLeft = obj.rotation % 2 === 0;
  const p0 = isLeft ? isoToScreen(0, obj.x + 0.2) : isoToScreen(obj.x + 0.2, 0);
  const p1 = isLeft ? isoToScreen(0, obj.x + 1.8) : isoToScreen(obj.x + 1.8, 0);

  fillPoly(
    ctx,
    [
      [p0.x, p0.y - 44],
      [p1.x, p1.y - 44],
      [p1.x, p1.y - 40],
      [p0.x, p0.y - 40],
    ],
    PALETTE.oakLight,
    PALETTE.outline
  );

  // Cute trinkets on the shelf (mini plant + candle/jar)
  const midX = (p0.x + p1.x) / 2;
  const midY = (p0.y + p1.y) / 2;
  px(ctx, midX - 8, midY - 48, PALETTE.outline, 5, 5);
  px(ctx, midX - 7, midY - 47, PALETTE.leafMid, 3, 3);
  px(ctx, midX + 3, midY - 49, PALETTE.outline, 5, 6);
  px(ctx, midX + 4, midY - 48, PALETTE.cream, 3, 4);
}

function drawWallClock(ctx: CanvasRenderingContext2D, obj: RoomObject, animTick: number) {
  const isLeft = obj.rotation % 2 === 0;
  const c = isLeft ? isoToScreen(0, obj.x + 1) : isoToScreen(obj.x + 1, 0);

  // Two tiny side-by-side time zone clocks!
  const offsets = [-8, 6];
  offsets.forEach((dx, idx) => {
    const cx = c.x + dx;
    const cy = c.y - 44 + (isLeft ? -dx * 0.45 : dx * 0.45);
    px(ctx, cx - 5, cy - 5, PALETTE.outline, 10, 10);
    px(ctx, cx - 4, cy - 4, idx === 0 ? PALETTE.cream : PALETTE.wallTrim, 8, 8);
    // Clock hands
    px(ctx, cx, cy - 3, PALETTE.outline, 1, 3);
    px(ctx, cx, cy, PALETTE.terracotta, animTick % 2 === 0 ? 3 : 2, 1);
  });
}

function drawCorkboard(ctx: CanvasRenderingContext2D, obj: RoomObject) {
  const isLeft = obj.rotation % 2 === 0;
  const p0 = isLeft ? isoToScreen(0, obj.x + 0.25) : isoToScreen(obj.x + 0.25, 0);
  const p1 = isLeft ? isoToScreen(0, obj.x + 1.75) : isoToScreen(obj.x + 1.75, 0);

  fillPoly(
    ctx,
    [
      [p0.x, p0.y - 50],
      [p1.x, p1.y - 50],
      [p1.x, p1.y - 30],
      [p0.x, p0.y - 30],
    ],
    PALETTE.oakLight,
    PALETTE.outline
  );
  fillPoly(
    ctx,
    [
      [p0.x + (isLeft ? -2 : 2), p0.y - 48],
      [p1.x + (isLeft ? 2 : -2), p1.y - 48],
      [p1.x + (isLeft ? 2 : -2), p1.y - 32],
      [p0.x + (isLeft ? -2 : 2), p0.y - 32],
    ],
    '#D7A876',
    PALETTE.outlineSoft
  );

  // Tiny pinned sticky notes
  const midX = (p0.x + p1.x) / 2;
  const midY = (p0.y + p1.y) / 2;
  px(ctx, midX - 7, midY - 45, PALETTE.cream, 5, 5);
  px(ctx, midX + 2, midY - 43, PALETTE.peachAccent, 5, 5);
  px(ctx, midX - 2, midY - 37, PALETTE.oliveLight, 5, 4);
}

/**
 * Draws a single room object onto the logical pixel canvas.
 */
export function drawRoomObject(
  ctx: CanvasRenderingContext2D,
  obj: RoomObject,
  opts: {
    period: Exclude<LightingMode, 'auto'>;
    animTick: number;
    selected?: boolean;
    hovered?: boolean;
    catPurrUntil?: number;
    style?: RoomStyleConfig;
  }
) {
  ctx.save();
  const activeStyle = opts.style ?? DEFAULT_ROOM_STYLE;

  switch (obj.type) {
    case 'bed':
      drawBed(ctx, obj, activeStyle);
      break;
    case 'rug':
      drawRug(ctx, obj, activeStyle);
      break;
    case 'desk':
      drawDesk(ctx, obj, opts.period);
      break;
    case 'bookshelf':
      drawBookshelf(ctx, obj);
      break;
    case 'plant':
      drawPlant(ctx, obj);
      break;
    case 'cat':
      drawCat(ctx, obj, opts.animTick, opts.catPurrUntil ?? 0);
      break;
    case 'tv':
      drawTv(ctx, obj, opts.animTick);
      break;
    case 'laptop':
      drawLaptop(ctx, obj, opts.animTick);
      break;
    case 'easel':
      drawEasel(ctx, obj);
      break;
    case 'puzzle_table':
      drawPuzzleTable(ctx, obj);
      break;
    case 'window':
      drawWindow(ctx, obj, opts.period);
      break;
    case 'wall_shelf':
      drawWallShelf(ctx, obj);
      break;
    case 'wall_clock':
      drawWallClock(ctx, obj, opts.animTick);
      break;
    case 'corkboard':
      drawCorkboard(ctx, obj);
      break;
  }

  // Subtle dashed selection/hover highlight indicator
  if (opts.selected || opts.hovered) {
    const meta = OBJECT_CATALOG[obj.type];
    if (meta.kind === 'floor') {
      const { w, d } = getFootprint(obj.type, obj.rotation);
      const pN = isoToScreen(obj.x, obj.y);
      const pE = isoToScreen(obj.x + w, obj.y);
      const pS = isoToScreen(obj.x + w, obj.y + d);
      const pW = isoToScreen(obj.x, obj.y + d);
      ctx.strokeStyle = opts.selected ? '#3D261C' : 'rgba(61, 38, 28, 0.55)';
      ctx.lineWidth = opts.selected ? 1.5 : 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(Math.round(pN.x), Math.round(pN.y));
      ctx.lineTo(Math.round(pE.x), Math.round(pE.y));
      ctx.lineTo(Math.round(pS.x), Math.round(pS.y));
      ctx.lineTo(Math.round(pW.x), Math.round(pW.y));
      ctx.closePath();
      ctx.stroke();
    } else {
      const isLeft = obj.rotation % 2 === 0;
      const p0 = isLeft ? isoToScreen(0, obj.x) : isoToScreen(obj.x, 0);
      const p1 = isLeft ? isoToScreen(0, obj.x + meta.width) : isoToScreen(obj.x + meta.width, 0);
      ctx.strokeStyle = opts.selected ? '#3D261C' : 'rgba(61, 38, 28, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(Math.round(p0.x), Math.round(p0.y - 56));
      ctx.lineTo(Math.round(p1.x), Math.round(p1.y - 56));
      ctx.lineTo(Math.round(p1.x), Math.round(p1.y - 18));
      ctx.lineTo(Math.round(p0.x), Math.round(p0.y - 18));
      ctx.closePath();
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Hit-tests a logical (sx, sy) coordinate against sorted room objects (front-to-back).
 */
export function hitTestObject(sortedObjects: RoomObject[], sx: number, sy: number): RoomObject | null {
  for (let i = sortedObjects.length - 1; i >= 0; i--) {
    const obj = sortedObjects[i];
    const meta = OBJECT_CATALOG[obj.type];

    if (meta.kind === 'wall') {
      const isLeft = obj.rotation % 2 === 0;
      const p0 = isLeft ? isoToScreen(0, obj.x) : isoToScreen(obj.x, 0);
      const p1 = isLeft ? isoToScreen(0, obj.x + meta.width) : isoToScreen(obj.x + meta.width, 0);
      const minX = Math.min(p0.x, p1.x) - 2;
      const maxX = Math.max(p0.x, p1.x) + 2;
      if (sx >= minX && sx <= maxX) {
        const t = (sx - p0.x) / (p1.x - p0.x || 1);
        const wallBaseY = p0.y + (p1.y - p0.y) * Math.max(0, Math.min(1, t));
        if (sy >= wallBaseY - 58 && sy <= wallBaseY - 14) {
          return obj;
        }
      }
      continue;
    }

    // Floor item bounding diamond + vertical sprite height
    const { w, d } = getFootprint(obj.type, obj.rotation);
    const pN = isoToScreen(obj.x, obj.y);
    const pE = isoToScreen(obj.x + w, obj.y);
    const pS = isoToScreen(obj.x + w, obj.y + d);
    const pW = isoToScreen(obj.x, obj.y + d);

    const minX = pW.x - 2;
    const maxX = pE.x + 2;
    const heightPad = meta.isFlatFloor ? 4 : obj.type === 'bookshelf' ? 32 : 22;
    const minY = pN.y - heightPad;
    const maxY = pS.y + 2;

    if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
      return obj;
    }
  }
  return null;
}

/**
 * Generates a small standalone pixel preview canvas data URL for furniture tray thumbnails.
 */
const thumbnailCache = new Map<ObjectType, string>();

export function getObjectThumbnailUrl(type: ObjectType): string {
  const cached = thumbnailCache.get(type);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 56;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.imageSmoothingEnabled = false;
  const meta = OBJECT_CATALOG[type];

  // Center the item inside the 64x56 preview box using a temporary offset transform
  const dummyObj: RoomObject = {
    id: 'thumb',
    room_code: 'thumb',
    type,
    x: 0,
    y: 0,
    rotation: 0,
    z_index: 0,
    placed_by: 'thumb',
  };

  if (meta.kind === 'wall') {
    // Shift ORIGIN_X/ORIGIN_Y into the 64x56 thumbnail
    ctx.save();
    ctx.translate(44 - ORIGIN_X, 66 - ORIGIN_Y);
    drawRoomObject(ctx, dummyObj, { period: 'day', animTick: 0 });
    ctx.restore();
  } else {
    const { w, d } = getFootprint(type, 0);
    const center = isoToScreen(w / 2, d / 2);
    const yShift = meta.isFlatFloor ? 34 : 42;
    const scale = meta.isFlatFloor || type === 'bed' ? 0.58 : 0.92;
    ctx.save();
    ctx.translate(32, yShift);
    ctx.scale(scale, scale);
    ctx.translate(-center.x, -center.y);
    drawRoomObject(ctx, dummyObj, { period: 'day', animTick: 0 });
    ctx.restore();
  }

  const url = canvas.toDataURL();
  thumbnailCache.set(type, url);
  return url;
}

export function drawRoomAtmosphereTint(
  ctx: CanvasRenderingContext2D,
  period: Exclude<LightingMode, 'auto'>
) {
  if (period === 'day') return;

  const cTop = isoToScreen(0, 0, 0);
  const cRight = isoToScreen(GRID_SIZE, 0, 0);
  const cLeft = isoToScreen(0, GRID_SIZE, 0);
  const cBottom = isoToScreen(GRID_SIZE, GRID_SIZE, 0);
  const wallThick = 6;
  const floorThick = 9;

  const tintColor =
    period === 'golden' ? 'rgba(255, 178, 92, 0.11)' : 'rgba(28, 34, 68, 0.24)';

  fillPoly(
    ctx,
    [
      [cTop.x, cTop.y - WALL_HEIGHT_PX - wallThick],
      [cRight.x + wallThick, cRight.y - WALL_HEIGHT_PX - 3],
      [cRight.x + wallThick, cRight.y + floorThick - 3],
      [cRight.x, cRight.y + floorThick],
      [cBottom.x, cBottom.y + floorThick],
      [cLeft.x, cLeft.y + floorThick],
      [cLeft.x - wallThick, cLeft.y + floorThick - 3],
      [cLeft.x - wallThick, cLeft.y - WALL_HEIGHT_PX - 3],
    ],
    tintColor
  );
}

export { HALF_H, HALF_W };
