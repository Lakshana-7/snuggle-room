import React, { useEffect, useMemo, useRef, useState } from 'react';
import { OBJECT_CATALOG } from '../data/catalog';
import {
  LOGICAL_H,
  LOGICAL_W,
  clampFloorPosition,
  hasFloorCollision,
  hasWallCollision,
  isoToScreen,
  screenToIsoFloor,
  screenToWallSlot,
  sortObjectsForRender,
} from '../engine/isoMath';
import {
  drawPlacementHighlight,
  drawRoomAtmosphereTint,
  drawRoomObject,
  drawRoomShell,
  hitTestObject,
} from '../engine/sprites';
import { DEFAULT_ROOM_STYLE } from '../data/roomThemes';
import type { LightingMode, ObjectType, RoomObject, RoomStyleConfig } from '../types/room';

interface GhostPlacement {
  type: ObjectType;
  x: number;
  y: number;
  rotation: number;
  valid: boolean;
}

interface RoomBadges {
  letters?: number;
  capsules?: number;
  bucket?: number;
}

interface RoomCanvasProps {
  objects: RoomObject[];
  decorateMode: boolean;
  lightingPeriod: Exclude<LightingMode, 'auto'>;
  style?: RoomStyleConfig | null;
  selectedObjectId: string | null;
  pendingPlaceType: ObjectType | null;
  pendingRotation: number;
  catPurrUntil: number;
  badges?: RoomBadges;
  interactive?: boolean;
  onSelectObject: (id: string | null) => void;
  onMoveObject: (id: string, x: number, y: number, rotation: number) => void;
  onPlacePending: (type: ObjectType, x: number, y: number, rotation: number) => void;
  onInspectObject: (obj: RoomObject) => void;
}

export const RoomCanvas: React.FC<RoomCanvasProps> = ({
  objects,
  decorateMode,
  lightingPeriod,
  style,
  selectedObjectId,
  pendingPlaceType,
  pendingRotation,
  catPurrUntil,
  badges,
  interactive = true,
  onSelectObject,
  onMoveObject,
  onPlacePending,
  onInspectObject,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [animTick, setAnimTick] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [ghost, setGhost] = useState<GhostPlacement | null>(null);

  const dragRef = useRef<{
    objectId: string;
    type: ObjectType;
    origX: number;
    origY: number;
    origRot: number;
    curX: number;
    curY: number;
    curRot: number;
    valid: boolean;
    moved: boolean;
  } | null>(null);

  const sortedObjects = useMemo(() => sortObjectsForRender(objects), [objects]);

  // Subtle idle animation timer (cat blink/tail, clock tick, TV screen)
  useEffect(() => {
    const id = window.setInterval(() => {
      setAnimTick((t) => (t + 1) % 10000);
    }, 320);
    return () => window.clearInterval(id);
  }, []);

  // Clear ghost when leaving decorate mode or cancelling pending placement
  useEffect(() => {
    if (!decorateMode || !pendingPlaceType) {
      setGhost(null);
    }
  }, [decorateMode, pendingPlaceType]);

  // Render canvas whenever state or animation tick changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeStyle = style ?? DEFAULT_ROOM_STYLE;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    drawRoomShell(ctx, lightingPeriod, sortedObjects, decorateMode, activeStyle);

    // Highlight active drag/pending placement target underneath objects
    if (decorateMode && ghost) {
      drawPlacementHighlight(ctx, ghost.type, ghost.x, ghost.y, ghost.rotation, ghost.valid);
    }

    // Build render list (substituting live dragged position if dragging an existing object)
    const activeDrag = dragRef.current;
    const objectsToDraw = activeDrag
      ? sortObjectsForRender(
          sortedObjects.map((o) =>
            o.id === activeDrag.objectId
              ? { ...o, x: activeDrag.curX, y: activeDrag.curY, rotation: activeDrag.curRot }
              : o
          )
        )
      : sortedObjects;

    for (const obj of objectsToDraw) {
      drawRoomObject(ctx, obj, {
        period: lightingPeriod,
        animTick,
        selected: decorateMode && obj.id === selectedObjectId,
        hovered: obj.id === hoveredId,
        catPurrUntil,
        style: activeStyle,
      });

      // Subtle floating pixel badge on desk/shelf/corkboard when items are waiting
      if (!decorateMode && badges) {
        const hasBadge =
          (obj.type === 'desk' && (badges.letters ?? 0) > 0) ||
          (obj.type === 'wall_shelf' && (badges.capsules ?? 0) > 0) ||
          (obj.type === 'corkboard' && (badges.bucket ?? 0) > 0);
        if (hasBadge) {
          const pt =
            obj.type === 'desk'
              ? isoToScreen(obj.x + 0.8, obj.y + 0.5, 1.35)
              : obj.rotation % 2 === 0
                ? isoToScreen(0, obj.x + 1, 3.2)
                : isoToScreen(obj.x + 1, 0, 3.2);
          const bob = animTick % 4 < 2 ? 0 : -1;
          ctx.fillStyle = '#3D261C';
          ctx.fillRect(Math.round(pt.x - 3), Math.round(pt.y - 3 + bob), 6, 6);
          ctx.fillStyle = '#CE785E';
          ctx.fillRect(Math.round(pt.x - 2), Math.round(pt.y - 2 + bob), 4, 4);
        }
      }
    }

    // Subtle day/night cozy atmosphere tint clipped cleanly to the room silhouette
    drawRoomAtmosphereTint(ctx, lightingPeriod);
  }, [
    sortedObjects,
    decorateMode,
    lightingPeriod,
    animTick,
    selectedObjectId,
    hoveredId,
    ghost,
    catPurrUntil,
    badges,
    style,
  ]);

  function clientToLogical(clientX: number, clientY: number): { sx: number; sy: number } {
    const canvas = canvasRef.current;
    if (!canvas) return { sx: 0, sy: 0 };
    const rect = canvas.getBoundingClientRect();
    // Respect object-fit: contain letterboxing
    const scale = Math.min(rect.width / LOGICAL_W, rect.height / LOGICAL_H);
    const renderedW = LOGICAL_W * scale;
    const renderedH = LOGICAL_H * scale;
    const offsetX = rect.left + (rect.width - renderedW) / 2;
    const offsetY = rect.top + (rect.height - renderedH) / 2;
    return {
      sx: (clientX - offsetX) / scale,
      sy: (clientY - offsetY) / scale,
    };
  }

  function computeSlotForPointer(
    sx: number,
    sy: number,
    type: ObjectType,
    rotation: number,
    ignoreId?: string
  ): GhostPlacement {
    const meta = OBJECT_CATALOG[type];
    if (meta.kind === 'wall') {
      const slot = screenToWallSlot(sx, sy, type);
      const valid = !hasWallCollision(objects, type, slot.x, slot.rotation, ignoreId);
      return { type, x: slot.x, y: 0, rotation: slot.rotation, valid };
    }

    const iso = screenToIsoFloor(sx, sy);
    const clamped = clampFloorPosition(type, rotation, Math.floor(iso.x), Math.floor(iso.y));
    const valid = !hasFloorCollision(objects, type, clamped.x, clamped.y, rotation, ignoreId);
    return { type, x: clamped.x, y: clamped.y, rotation, valid };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    const { sx, sy } = clientToLogical(e.clientX, e.clientY);

    if (decorateMode && pendingPlaceType) {
      const target = computeSlotForPointer(sx, sy, pendingPlaceType, pendingRotation);
      if (target.valid) {
        onPlacePending(pendingPlaceType, target.x, target.y, target.rotation);
        setGhost(null);
      }
      return;
    }

    const hit = hitTestObject(sortedObjects, sx, sy);

    if (!decorateMode) {
      if (hit) {
        onInspectObject(hit);
      }
      return;
    }

    if (hit) {
      onSelectObject(hit.id);
      dragRef.current = {
        objectId: hit.id,
        type: hit.type,
        origX: hit.x,
        origY: hit.y,
        origRot: hit.rotation,
        curX: hit.x,
        curY: hit.y,
        curRot: hit.rotation,
        valid: true,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      onSelectObject(null);
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    const { sx, sy } = clientToLogical(e.clientX, e.clientY);

    if (decorateMode && pendingPlaceType) {
      const nextGhost = computeSlotForPointer(sx, sy, pendingPlaceType, pendingRotation);
      setGhost(nextGhost);
      setHoverLabel(`place ${OBJECT_CATALOG[pendingPlaceType].label}`);
      return;
    }

    const activeDrag = dragRef.current;
    if (activeDrag) {
      const slot = computeSlotForPointer(sx, sy, activeDrag.type, activeDrag.curRot, activeDrag.objectId);
      if (slot.x !== activeDrag.curX || slot.y !== activeDrag.curY || slot.rotation !== activeDrag.curRot) {
        activeDrag.moved = true;
      }
      activeDrag.curX = slot.x;
      activeDrag.curY = slot.y;
      activeDrag.curRot = slot.rotation;
      activeDrag.valid = slot.valid;
      setGhost(slot);
      return;
    }

    const hit = hitTestObject(sortedObjects, sx, sy);
    setHoveredId(hit?.id ?? null);
    if (hit) {
      const meta = OBJECT_CATALOG[hit.type];
      setHoverLabel(decorateMode ? `drag ${meta.label}` : meta.featureTitle);
    } else {
      setHoverLabel(null);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    const activeDrag = dragRef.current;
    if (!activeDrag) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setGhost(null);

    if (
      activeDrag.moved &&
      activeDrag.valid &&
      (activeDrag.curX !== activeDrag.origX ||
        activeDrag.curY !== activeDrag.origY ||
        activeDrag.curRot !== activeDrag.origRot)
    ) {
      onMoveObject(activeDrag.objectId, activeDrag.curX, activeDrag.curY, activeDrag.curRot);
    }
  }

  // Support HTML5 drag-and-drop from the FurnitureTray directly onto the canvas
  function handleDragOver(e: React.DragEvent<HTMLCanvasElement>) {
    if (!decorateMode) return;
    const draggedType = e.dataTransfer.getData('text/tinyroom-object') as ObjectType;
    if (!draggedType || !OBJECT_CATALOG[draggedType]) return;
    e.preventDefault();
    const { sx, sy } = clientToLogical(e.clientX, e.clientY);
    const slot = computeSlotForPointer(sx, sy, draggedType, pendingRotation);
    setGhost(slot);
  }

  function handleDrop(e: React.DragEvent<HTMLCanvasElement>) {
    if (!decorateMode) return;
    e.preventDefault();
    const draggedType = e.dataTransfer.getData('text/tinyroom-object') as ObjectType;
    if (!draggedType || !OBJECT_CATALOG[draggedType]) return;
    const { sx, sy } = clientToLogical(e.clientX, e.clientY);
    const slot = computeSlotForPointer(sx, sy, draggedType, pendingRotation);
    setGhost(null);
    if (slot.valid) {
      onPlacePending(draggedType, slot.x, slot.y, slot.rotation);
    }
  }

  return (
    <div className="room-canvas-wrap">
      <canvas
        ref={canvasRef}
        width={LOGICAL_W}
        height={LOGICAL_H}
        className={`room-canvas ${hoveredId || pendingPlaceType ? 'is-interactive' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          setHoveredId(null);
          setHoverLabel(null);
          if (!dragRef.current) setGhost(null);
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      />
      {interactive && hoverLabel && (
        <div className="canvas-hover-pill" aria-live="polite">
          {hoverLabel}
        </div>
      )}
    </div>
  );
};
