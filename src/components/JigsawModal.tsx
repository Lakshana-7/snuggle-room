import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyPieceMove,
  countCorrectPieces,
  createCozyStarterPuzzleImage,
  createEmptyPlacements,
  getUnplacedPieceIds,
  isPuzzleSolved,
} from '../engine/jigsawLogic';
import type { PuzzleGame, RoomPhoto } from '../types/room';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface JigsawModalProps {
  puzzle: PuzzleGame | null;
  photos: RoomPhoto[];
  onSavePuzzle: (payload: {
    image_data: string;
    grid_size: 3 | 4 | 5;
    placements: (number | null)[];
  }) => Promise<void>;
  onClose: () => void;
}

function PieceTile({
  imageUrl,
  gridSize,
  pieceId,
  isSelected,
  isCorrect,
  onClick,
}: {
  imageUrl: string;
  gridSize: number;
  pieceId: number;
  isSelected?: boolean;
  isCorrect?: boolean;
  onClick: () => void;
}) {
  const row = Math.floor(pieceId / gridSize);
  const col = pieceId % gridSize;
  const pct = (idx: number) => (gridSize <= 1 ? 0 : (idx / (gridSize - 1)) * 100);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`jigsaw-piece ${isSelected ? 'is-selected' : ''} ${isCorrect ? 'is-correct' : ''}`}
      style={{
        backgroundImage: `url(${imageUrl})`,
        backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
        backgroundPosition: `${pct(col)}% ${pct(row)}%`,
      }}
      title={`piece #${pieceId + 1}`}
      aria-label={`puzzle piece ${pieceId + 1}`}
    />
  );
}

export const JigsawModal: React.FC<JigsawModalProps> = ({
  puzzle,
  photos,
  onSavePuzzle,
  onClose,
}) => {
  const starterImg = useMemo(() => createCozyStarterPuzzleImage(), []);
  const imageData = puzzle?.image_data || starterImg;
  const gridSize: 3 | 4 | 5 = puzzle?.grid_size ?? 3;
  const placements = useMemo(
    () =>
      puzzle && puzzle.placements.length === gridSize * gridSize
        ? puzzle.placements
        : createEmptyPlacements(gridSize),
    [puzzle, gridSize]
  );

  const [selectedPieceId, setSelectedPieceId] = useState<number | null>(null);
  const [peekReference, setPeekReference] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Initialize starter puzzle on first open if none exists yet
  useEffect(() => {
    if (!puzzle && starterImg) {
      void onSavePuzzle({
        image_data: starterImg,
        grid_size: 3,
        placements: createEmptyPlacements(3),
      });
    }
  }, [puzzle, starterImg, onSavePuzzle]);

  const unplaced = useMemo(() => getUnplacedPieceIds(gridSize, placements), [gridSize, placements]);

  // Keep a deterministic shuffled tray order for unplaced pieces
  useEffect(() => {
    const arr = [...unplaced];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    setShuffledOrder(arr);
  }, [imageData, gridSize]);

  const trayPieces = useMemo(() => {
    const unplacedSet = new Set(unplaced);
    const ordered = shuffledOrder.filter((id) => unplacedSet.has(id));
    for (const id of unplaced) {
      if (!ordered.includes(id)) ordered.push(id);
    }
    return ordered;
  }, [unplaced, shuffledOrder]);

  const total = gridSize * gridSize;
  const matched = countCorrectPieces(gridSize, placements);
  const solved = isPuzzleSolved(gridSize, placements);

  async function handleSlotClick(slotIdx: number) {
    const existingPiece = placements[slotIdx];

    // If user selected a piece, place or swap it into slotIdx
    if (selectedPieceId !== null) {
      const next = applyPieceMove(placements, selectedPieceId, slotIdx);
      setSelectedPieceId(null);
      if (isPuzzleSolved(gridSize, next)) {
        soundEngine.seal();
      } else if (next[slotIdx] === slotIdx) {
        soundEngine.check();
      } else {
        soundEngine.place();
      }
      await onSavePuzzle({ image_data: imageData, grid_size: gridSize, placements: next });
      return;
    }

    // Otherwise select the piece currently sitting in this slot (to swap/move)
    if (existingPiece !== null) {
      soundEngine.click();
      setSelectedPieceId(existingPiece);
    }
  }

  async function handleStartNewPuzzle(nextImg: string, nextGrid: 3 | 4 | 5) {
    setSelectedPieceId(null);
    soundEngine.rotate();
    await onSavePuzzle({
      image_data: nextImg,
      grid_size: nextGrid,
      placements: createEmptyPlacements(nextGrid),
    });
  }

  function handleUploadPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      // Crop/resize uploaded image into a square 360x360 JPEG for fast sync
      const img = new Image();
      img.onload = () => {
        const size = 360;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - minSide) / 2;
        const sy = (img.naturalHeight - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        void handleStartNewPuzzle(c.toDataURL('image/jpeg', 0.85), gridSize);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-booth" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title inline-icon-text">
              <PixelIcon name="puzzle" size={22} /> shared jigsaw table
            </h2>
            <p className="modal-subtitle">
              {solved
                ? 'puzzle complete! every piece snapped into place.'
                : `${matched} of ${total} pieces matched · select a piece then tap a slot`}
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="jigsaw-controls">
          <div className="preset-chips">
            {([3, 4, 5] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                className={`preset-chip ${gridSize === sz ? 'is-selected' : ''}`}
                onClick={() => void handleStartNewPuzzle(imageData, sz)}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>

          <div className="jigsaw-action-btns">
            <button
              type="button"
              className={`preset-chip ${peekReference ? 'is-selected' : ''}`}
              onClick={() => setPeekReference((p) => !p)}
            >
              {peekReference ? 'hide peek' : 'peek photo'}
            </button>
            <button
              type="button"
              className="btn-ghost-xs"
              onClick={() => void handleStartNewPuzzle(imageData, gridSize)}
            >
              reset board
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleUploadPhoto}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              upload photo
            </button>
          </div>
        </div>

        {solved && (
          <div className="jigsaw-win-banner">
            <PixelIcon name="sparkle" size={16} /> puzzle complete! nicely done together
          </div>
        )}

        <div className="jigsaw-layout">
          {/* Puzzle Board */}
          <div
            className="jigsaw-board"
            style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}
          >
            {peekReference && (
              <img
                src={imageData}
                alt="puzzle reference"
                className="jigsaw-peek-bg"
                aria-hidden="true"
              />
            )}
            {placements.map((pieceId, slotIdx) => (
              <div
                key={slotIdx}
                className={`jigsaw-slot ${selectedPieceId !== null ? 'is-targetable' : ''}`}
                onClick={() => {
                  if (pieceId === null) void handleSlotClick(slotIdx);
                }}
              >
                {pieceId !== null ? (
                  <PieceTile
                    imageUrl={imageData}
                    gridSize={gridSize}
                    pieceId={pieceId}
                    isSelected={selectedPieceId === pieceId}
                    isCorrect={pieceId === slotIdx}
                    onClick={() => void handleSlotClick(slotIdx)}
                  />
                ) : (
                  <span className="slot-empty-num">{slotIdx + 1}</span>
                )}
              </div>
            ))}
          </div>

          {/* Piece Tray & Photo Wall Picker */}
          <div className="jigsaw-side">
            <div className="booth-section-title">
              pieces left ({trayPieces.length})
            </div>
            {trayPieces.length === 0 ? (
              <p className="empty-note">all pieces placed on the board!</p>
            ) : (
              <div className="jigsaw-tray">
                {trayPieces.map((pieceId) => (
                  <PieceTile
                    key={pieceId}
                    imageUrl={imageData}
                    gridSize={gridSize}
                    pieceId={pieceId}
                    isSelected={selectedPieceId === pieceId}
                    onClick={() => {
                      soundEngine.click();
                      setSelectedPieceId(selectedPieceId === pieceId ? null : pieceId);
                    }}
                  />
                ))}
              </div>
            )}

            {photos.length > 0 && (
              <div className="jigsaw-wall-picks">
                <div className="booth-section-title" style={{ marginTop: 12 }}>
                  or use a photo wall strip
                </div>
                <div className="jigsaw-wall-thumbs">
                  {photos.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="jigsaw-thumb-btn"
                      onClick={() => void handleStartNewPuzzle(p.storage_path, gridSize)}
                      title="use this photo for puzzle"
                    >
                      <img src={p.storage_path} alt={p.layout} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
