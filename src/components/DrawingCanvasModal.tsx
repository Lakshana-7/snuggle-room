import React, { useEffect, useRef, useState } from 'react';
import type { CanvasPoint, CanvasStroke, CanvasStrokeData } from '../types/room';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface DrawingCanvasModalProps {
  strokes: CanvasStroke[];
  currentNickname: string;
  onAddStroke: (data: CanvasStrokeData) => Promise<void>;
  onUndoStroke: (strokeId: string) => Promise<void>;
  onClearStrokes: () => Promise<void>;
  onPinToWall?: (dataUrl: string) => Promise<void>;
  onClose: () => void;
}

const SWATCHES = [
  { color: '#3D261C', label: 'cocoa ink' },
  { color: '#CE785E', label: 'terracotta' },
  { color: '#EFA98B', label: 'warm peach' },
  { color: '#7B8D58', label: 'olive green' },
  { color: '#F7D774', label: 'sun gold' },
  { color: '#8CA8BE', label: 'sky slate' },
  { color: '#2E2220', label: 'midnight' },
  { color: '#FBF5E6', label: 'paper eraser' },
];

const BRUSH_SIZES = [3, 6, 12, 20];
const CANVAS_W = 640;
const CANVAS_H = 440;

function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: CanvasStrokeData,
  w: number,
  h: number
) {
  if (stroke.points.length === 0) return;
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineWidth = stroke.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.points.length === 1) {
    ctx.beginPath();
    ctx.arc(stroke.points[0].x * w, stroke.points[0].y * h, stroke.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * w, stroke.points[0].y * h);
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i].x * w, stroke.points[i].y * h);
  }
  ctx.stroke();
  ctx.restore();
}

export const DrawingCanvasModal: React.FC<DrawingCanvasModalProps> = ({
  strokes,
  currentNickname,
  onAddStroke,
  onUndoStroke,
  onClearStrokes,
  onPinToWall,
  onClose,
}) => {
  const [color, setColor] = useState(SWATCHES[0].color);
  const [brushSize, setBrushSize] = useState(6);
  const [activePoints, setActivePoints] = useState<CanvasPoint[] | null>(null);
  const [pinning, setPinning] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const pointsRef = useRef<CanvasPoint[]>([]);

  // Render background paper + all persisted strokes + live in-progress stroke
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FBF5E6';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle sketchbook dot grid
    ctx.fillStyle = 'rgba(61, 38, 28, 0.08)';
    for (let y = 20; y < CANVAS_H; y += 24) {
      for (let x = 20; x < CANVAS_W; x += 24) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    for (const s of strokes) {
      drawStrokePath(ctx, s.data, CANVAS_W, CANVAS_H);
    }

    if (activePoints && activePoints.length > 0) {
      drawStrokePath(
        ctx,
        { color, width: brushSize, author: currentNickname, points: activePoints },
        CANVAS_W,
        CANVAS_H
      );
    }
  }, [strokes, activePoints, color, brushSize, currentNickname]);

  function toNormalizedPoint(e: React.PointerEvent<HTMLCanvasElement>): CanvasPoint {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / (rect.width || 1))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / (rect.height || 1))),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = true;
    const pt = toNormalizedPoint(e);
    pointsRef.current = [pt];
    setActivePoints([pt]);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const pt = toNormalizedPoint(e);
    const prev = pointsRef.current[pointsRef.current.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.003) return;
    pointsRef.current = [...pointsRef.current, pt];
    setActivePoints(pointsRef.current);
  }

  async function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const pts = pointsRef.current;
    pointsRef.current = [];
    setActivePoints(null);
    if (pts.length === 0) return;

    await onAddStroke({
      color,
      width: brushSize,
      author: currentNickname,
      points: pts,
    });
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    soundEngine.seal();
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'snuggle-room-easel.png';
    a.click();
  }

  async function handlePinToWall() {
    if (!onPinToWall || !canvasRef.current) return;
    setPinning(true);
    try {
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.85);
      await onPinToWall(dataUrl);
      soundEngine.seal();
    } finally {
      setPinning(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-booth" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title inline-icon-text">
              <PixelIcon name="brush" size={22} /> shared art easel
            </h2>
            <p className="modal-subtitle">
              doodle together in real time · {strokes.length} stroke{strokes.length === 1 ? '' : 's'}
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="easel-toolbar">
          <div className="swatch-row" role="group" aria-label="brush colors">
            {SWATCHES.map((sw) => (
              <button
                key={sw.color}
                type="button"
                className={`swatch-btn ${color === sw.color ? 'is-selected' : ''}`}
                style={{ backgroundColor: sw.color }}
                onClick={() => {
                  soundEngine.click();
                  setColor(sw.color);
                }}
                title={sw.label}
                aria-label={sw.label}
              />
            ))}
          </div>

          <div className="brush-sizes" role="group" aria-label="brush size">
            {BRUSH_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                className={`preset-chip ${brushSize === sz ? 'is-selected' : ''}`}
                onClick={() => setBrushSize(sz)}
              >
                {sz}px
              </button>
            ))}
          </div>

          <div className="easel-actions">
            <button
              type="button"
              className="btn-ghost-xs"
              disabled={strokes.length === 0}
              onClick={() => {
                const last = strokes[strokes.length - 1];
                if (last) {
                  soundEngine.remove();
                  void onUndoStroke(last.id);
                }
              }}
            >
              undo
            </button>
            <button
              type="button"
              className="btn-ghost-xs"
              disabled={strokes.length === 0}
              onClick={() => {
                soundEngine.remove();
                void onClearStrokes();
              }}
            >
              clear
            </button>
          </div>
        </div>

        <div className="easel-canvas-frame">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="easel-canvas"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => void handlePointerUp(e)}
            onPointerCancel={(e) => void handlePointerUp(e)}
          />
        </div>

        <div className="booth-export-row" style={{ marginTop: 12 }}>
          <button type="button" className="btn-secondary" onClick={handleDownloadPng}>
            download png
          </button>
          {onPinToWall && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => void handlePinToWall()}
              disabled={pinning}
            >
              {pinning ? 'pinning...' : 'pin art to photo wall'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
