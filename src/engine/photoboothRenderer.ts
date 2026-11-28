import type {
  BoothCaptionFont,
  BoothFrameStyle,
  BoothSlotEntry,
  BoothSlotMode,
  BoothSticker,
  BoothStickerKind,
  PhotoboothAspect,
  PhotoboothFilter,
  PhotoboothLayout,
} from '../types/room';

export type FrameStyleId = BoothFrameStyle;
export type CaptionFontId = BoothCaptionFont;

export interface SlotRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderedSlotImages {
  mode: BoothSlotMode;
  primary: HTMLImageElement | null;
  secondary?: HTMLImageElement | null;
}

export interface PhotoboothRenderConfig {
  layout: PhotoboothLayout;
  aspect: PhotoboothAspect;
  frame: FrameStyleId;
  filter: PhotoboothFilter;
  caption: string;
  captionFont: CaptionFontId;
  slots: RenderedSlotImages[];
  stickers: BoothSticker[];
  selectedStickerId?: string | null;
  activeSlotIndex?: number | null;
}

export function createEmptyBoothSlots(count = 8): BoothSlotEntry[] {
  return Array.from({ length: count }, () => ({
    mode: 'single',
    primaryUrl: null,
    secondaryUrl: null,
  }));
}

export function getSlotCount(layout: PhotoboothLayout): number {
  if (layout === 'strip-8') return 8;
  return 4;
}

export function getCanvasDimensions(
  layout: PhotoboothLayout,
  aspect: PhotoboothAspect
): { width: number; height: number } {
  if (aspect === 'strip') {
    return layout === 'strip-8' ? { width: 460, height: 680 } : { width: 320, height: 760 };
  }
  if (aspect === '4:6') return { width: 440, height: 660 };
  if (aspect === '1:1') return { width: 540, height: 540 };
  return { width: 450, height: 600 }; // 3:4
}

export function getSlotRects(
  layout: PhotoboothLayout,
  width: number,
  height: number
): SlotRect[] {
  const pad = Math.round(width * 0.065);
  const gap = Math.round(width * 0.032);
  const footerH = Math.round(height * 0.11);
  const innerW = width - pad * 2;
  const innerH = height - pad - footerH;

  if (layout === 'strip-4') {
    const slotH = (innerH - gap * 3) / 4;
    return Array.from({ length: 4 }, (_, i) => ({
      x: pad,
      y: pad + i * (slotH + gap),
      w: innerW,
      h: slotH,
    }));
  }

  if (layout === 'strip-8') {
    const colW = (innerW - gap) / 2;
    const slotH = (innerH - gap * 3) / 4;
    const rects: SlotRect[] = [];
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < 4; row++) {
        rects.push({
          x: pad + col * (colW + gap),
          y: pad + row * (slotH + gap),
          w: colW,
          h: slotH,
        });
      }
    }
    return rects;
  }

  if (layout === 'grid-2x2') {
    const cellW = (innerW - gap) / 2;
    const cellH = (innerH - gap) / 2;
    return [
      { x: pad, y: pad, w: cellW, h: cellH },
      { x: pad + cellW + gap, y: pad, w: cellW, h: cellH },
      { x: pad, y: pad + cellH + gap, w: cellW, h: cellH },
      { x: pad + cellW + gap, y: pad + cellH + gap, w: cellW, h: cellH },
    ];
  }

  // postcard-4x6: 1 large hero top + 3 smaller bottom moments
  const topH = innerH * 0.58;
  const botH = innerH - topH - gap;
  const botW = (innerW - gap * 2) / 3;
  return [
    { x: pad, y: pad, w: innerW, h: topH },
    { x: pad, y: pad + topH + gap, w: botW, h: botH },
    { x: pad + botW + gap, y: pad + topH + gap, w: botW, h: botH },
    { x: pad + (botW + gap) * 2, y: pad + topH + gap, w: botW, h: botH },
  ];
}

function drawFrameBackground(
  ctx: CanvasRenderingContext2D,
  frame: FrameStyleId,
  w: number,
  h: number
) {
  const paletteMap: Record<FrameStyleId, { bg: string; border: string; accent: string }> = {
    cream: { bg: '#FBF5E6', border: '#3D261C', accent: '#EFE3CB' },
    peach: { bg: '#F5B89E', border: '#3D261C', accent: '#FBE0D2' },
    rose: { bg: '#FAD9E6', border: '#4D303A', accent: '#FFF3F7' },
    lavender: { bg: '#E6DDF7', border: '#423557', accent: '#F6F1FF' },
    olive: { bg: '#839660', border: '#3D261C', accent: '#9BAE77' },
    cocoa: { bg: '#4A3026', border: '#2A1811', accent: '#624235' },
    check: { bg: '#FBF5E6', border: '#3D261C', accent: '#F2B49A' },
  };

  const p = paletteMap[frame];
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);

  if (frame === 'check') {
    ctx.fillStyle = p.accent;
    const size = 18;
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        if (((x / size + y / size) | 0) % 2 === 0) {
          ctx.fillRect(x, y, size, size);
        }
      }
    }
  } else {
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  }

  ctx.strokeStyle = p.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

function applyCanvasFilter(filter: PhotoboothFilter): string {
  switch (filter) {
    case 'warm':
      return 'sepia(0.28) saturate(1.15) brightness(1.03)';
    case 'bw':
      return 'grayscale(1) contrast(1.08)';
    case 'peach':
      return 'sepia(0.18) hue-rotate(-10deg) saturate(1.22) brightness(1.04)';
    default:
      return 'none';
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  rect: SlotRect,
  filter: PhotoboothFilter
) {
  const imgRatio = img.naturalWidth / (img.naturalHeight || 1);
  const boxRatio = rect.w / (rect.h || 1);

  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = sh * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.filter = applyCanvasFilter(filter);
  ctx.drawImage(img, sx, sy, sw, sh, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

export function drawStickerOnContext(
  ctx: CanvasRenderingContext2D,
  sticker: BoothSticker,
  canvasW: number,
  canvasH: number,
  isSelected: boolean
) {
  const cx = sticker.x * canvasW;
  const cy = sticker.y * canvasH;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sticker.rotation);
  ctx.scale(sticker.scale, sticker.scale);

  drawStickerGlyph(ctx, sticker.kind, sticker.label);

  if (isSelected) {
    ctx.strokeStyle = '#3D261C';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    const box =
      sticker.kind === 'cities' ? 76 : sticker.kind === 'date' ? 46 : sticker.kind === 'tape' ? 40 : 24;
    ctx.strokeRect(-box, -20, box * 2, 40);
  }

  ctx.restore();
}

function drawStickerGlyph(
  ctx: CanvasRenderingContext2D,
  kind: BoothStickerKind,
  label?: string
) {
  const p = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };

  switch (kind) {
    case 'heart':
      p(-12, -8, 8, 8, '#CE785E');
      p(4, -8, 8, 8, '#CE785E');
      p(-16, -4, 32, 10, '#CE785E');
      p(-10, 6, 20, 6, '#CE785E');
      p(-4, 12, 8, 4, '#CE785E');
      p(-10, -4, 4, 4, '#FBF5E6');
      break;

    case 'star':
      p(-3, -16, 6, 32, '#F7D774');
      p(-16, -4, 32, 6, '#F7D774');
      p(-10, -10, 20, 18, '#F7D774');
      p(-12, 8, 8, 6, '#F7D774');
      p(4, 8, 8, 6, '#F7D774');
      p(-4, -8, 4, 4, '#FBF5E6');
      break;

    case 'sparkle':
      p(-2, -16, 4, 32, '#F7D774');
      p(-16, -2, 32, 4, '#F7D774');
      p(-6, -6, 12, 12, '#FBF5E6');
      break;

    case 'tape':
      ctx.fillStyle = 'rgba(239, 169, 139, 0.78)';
      ctx.fillRect(-34, -10, 68, 20);
      ctx.strokeStyle = 'rgba(61, 38, 28, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-34, -10, 68, 20);
      break;

    case 'flower':
      p(-6, -16, 12, 10, '#FBF5E6');
      p(-6, 6, 12, 10, '#FBF5E6');
      p(-16, -6, 10, 12, '#FBF5E6');
      p(6, -6, 10, 12, '#FBF5E6');
      p(-6, -6, 12, 12, '#F7D774');
      break;

    case 'cat':
      p(-14, -14, 6, 6, '#3D261C');
      p(8, -14, 6, 6, '#3D261C');
      p(-12, -12, 3, 4, '#EFA98B');
      p(9, -12, 3, 4, '#EFA98B');
      p(-14, -8, 28, 20, '#2E2220');
      p(-9, -2, 5, 5, '#F7D774');
      p(4, -2, 5, 5, '#F7D774');
      p(-2, 4, 4, 3, '#EFA98B');
      break;

    case 'date': {
      const text = label || 'NOV 27 2026';
      ctx.fillStyle = 'rgba(61, 38, 28, 0.86)';
      ctx.fillRect(-46, -12, 92, 24);
      ctx.fillStyle = '#F7D774';
      ctx.font = 'bold 12px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1);
      break;
    }

    case 'cities': {
      const text = label || 'NEAR × FAR';
      ctx.fillStyle = '#FBF5E6';
      ctx.fillRect(-74, -13, 148, 26);
      ctx.strokeStyle = '#3D261C';
      ctx.lineWidth = 2;
      ctx.strokeRect(-74, -13, 148, 26);
      ctx.fillStyle = '#3D261C';
      ctx.font = 'bold 10px Silkscreen, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 1);
      break;
    }
  }
}

export function renderPhotoboothCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cfg: PhotoboothRenderConfig,
  forExport = false
) {
  drawFrameBackground(ctx, cfg.frame, width, height);

  const rects = getSlotRects(cfg.layout, width, height);
  rects.forEach((rect, idx) => {
    const slot = cfg.slots[idx] ?? { mode: 'single', primary: null, secondary: null };

    ctx.fillStyle = '#EFE3CB';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    if (slot.mode === 'split') {
      const halfW = rect.w / 2;
      const leftRect: SlotRect = { x: rect.x, y: rect.y, w: halfW, h: rect.h };
      const rightRect: SlotRect = { x: rect.x + halfW, y: rect.y, w: halfW, h: rect.h };

      if (slot.primary) {
        drawCoverImage(ctx, slot.primary, leftRect, cfg.filter);
      } else if (!forExport) {
        ctx.fillStyle = '#8F7160';
        ctx.font = '700 11px Quicksand, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('you (left)', leftRect.x + leftRect.w / 2, leftRect.y + leftRect.h / 2);
      }

      if (slot.secondary) {
        drawCoverImage(ctx, slot.secondary, rightRect, cfg.filter);
      } else if (!forExport) {
        ctx.fillStyle = '#8F7160';
        ctx.font = '700 11px Quicksand, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('friend (right)', rightRect.x + rightRect.w / 2, rightRect.y + rightRect.h / 2);
      }

      // Crisp seam down the middle of split frame
      ctx.strokeStyle = cfg.frame === 'cocoa' ? '#FBF5E6' : '#3D261C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rect.x + halfW, rect.y);
      ctx.lineTo(rect.x + halfW, rect.y + rect.h);
      ctx.stroke();
    } else if (slot.primary) {
      drawCoverImage(ctx, slot.primary, rect, cfg.filter);
    } else if (!forExport) {
      ctx.fillStyle = '#8F7160';
      ctx.font = '700 13px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`slot ${idx + 1}`, rect.x + rect.w / 2, rect.y + rect.h / 2);
    }

    ctx.strokeStyle =
      !forExport && cfg.activeSlotIndex === idx
        ? '#CE785E'
        : cfg.frame === 'cocoa'
          ? '#FBF5E6'
          : '#3D261C';
    ctx.lineWidth = !forExport && cfg.activeSlotIndex === idx ? 3 : 2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  });

  // Footer caption & brand stamp
  const footerCenterY = height - Math.round(height * 0.055);
  const textColor = cfg.frame === 'cocoa' || cfg.frame === 'olive' ? '#FBF5E6' : '#3D261C';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const fontStack =
    cfg.captionFont === 'pixel'
      ? 'bold 13px Silkscreen, monospace'
      : cfg.captionFont === 'clean'
        ? '700 15px Nunito, sans-serif'
        : 'bold 20px Gaegu, cursive';

  ctx.font = fontStack;
  const label = cfg.caption.trim() || 'snuggle room';
  ctx.fillText(label, width / 2, footerCenterY);

  // Render stickers on top
  for (const sticker of cfg.stickers) {
    drawStickerOnContext(
      ctx,
      sticker,
      width,
      height,
      !forExport && sticker.id === cfg.selectedStickerId
    );
  }
}
