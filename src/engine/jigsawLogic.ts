export function createEmptyPlacements(gridSize: 3 | 4 | 5): (number | null)[] {
  return Array.from({ length: gridSize * gridSize }, () => null);
}

export function getUnplacedPieceIds(
  gridSize: 3 | 4 | 5,
  placements: (number | null)[]
): number[] {
  const total = gridSize * gridSize;
  const placed = new Set(placements.filter((v): v is number => v !== null));
  const missing: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!placed.has(i)) missing.push(i);
  }
  return missing;
}

export function isPuzzleSolved(gridSize: 3 | 4 | 5, placements: (number | null)[]): boolean {
  const total = gridSize * gridSize;
  if (placements.length !== total) return false;
  for (let i = 0; i < total; i++) {
    if (placements[i] !== i) return false;
  }
  return true;
}

export function countCorrectPieces(gridSize: 3 | 4 | 5, placements: (number | null)[]): number {
  const total = gridSize * gridSize;
  let count = 0;
  for (let i = 0; i < Math.min(total, placements.length); i++) {
    if (placements[i] === i) count += 1;
  }
  return count;
}

/**
 * Places `pieceId` into `targetSlot`. If `pieceId` was already on another board slot,
 * swaps or moves it cleanly; if `targetSlot` held another piece, returns that piece to tray
 * (or swaps with `fromSlot` when dragging/moving from a board slot).
 */
export function applyPieceMove(
  placements: (number | null)[],
  pieceId: number,
  targetSlot: number
): (number | null)[] {
  const next = [...placements];
  const prevSlot = next.findIndex((p) => p === pieceId);
  const displaced = next[targetSlot];

  next[targetSlot] = pieceId;
  if (prevSlot !== -1 && prevSlot !== targetSlot) {
    next[prevSlot] = displaced ?? null;
  }
  return next;
}

/**
 * Generates a built-in cozy starter illustration data URL so friends can play immediately.
 */
export function createCozyStarterPuzzleImage(): string {
  if (typeof document === 'undefined') return '';
  const size = 360;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm sunset sky
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#EFA98B');
  grad.addColorStop(0.55, '#F7D774');
  grad.addColorStop(1, '#FBF5E6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Rolling olive hills
  ctx.fillStyle = '#97AA70';
  ctx.beginPath();
  ctx.arc(90, 310, 150, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#7B8D58';
  ctx.beginPath();
  ctx.arc(265, 325, 165, Math.PI, 0);
  ctx.fill();

  // Cozy sun
  ctx.fillStyle = '#FBF5E6';
  ctx.beginPath();
  ctx.arc(265, 92, 34, 0, Math.PI * 2);
  ctx.fill();

  // Tiny cottage + chimney + cat silhouette
  ctx.fillStyle = '#FBF5E6';
  ctx.fillRect(120, 185, 110, 85);
  ctx.strokeStyle = '#3D261C';
  ctx.lineWidth = 4;
  ctx.strokeRect(120, 185, 110, 85);

  ctx.fillStyle = '#CE785E';
  ctx.beginPath();
  ctx.moveTo(106, 188);
  ctx.lineTo(175, 132);
  ctx.lineTo(244, 188);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm glowing window
  ctx.fillStyle = '#F7D774';
  ctx.fillRect(142, 208, 28, 28);
  ctx.strokeRect(142, 208, 28, 28);

  // Door
  ctx.fillStyle = '#B57F4F';
  ctx.fillRect(184, 214, 26, 56);
  ctx.strokeRect(184, 214, 26, 56);

  // Little black cat sitting in front
  ctx.fillStyle = '#2E2220';
  ctx.fillRect(88, 250, 22, 20);
  ctx.fillRect(90, 238, 18, 14);
  ctx.fillRect(90, 233, 5, 6);
  ctx.fillRect(103, 233, 5, 6);
  ctx.fillStyle = '#F7D774';
  ctx.fillRect(93, 242, 3, 3);
  ctx.fillRect(101, 242, 3, 3);

  return canvas.toDataURL('image/jpeg', 0.9);
}
