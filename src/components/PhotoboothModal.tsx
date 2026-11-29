import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  createEmptyBoothSlots,
  getCanvasDimensions,
  getSlotCount,
  renderPhotoboothCanvas,
  type CaptionFontId,
  type FrameStyleId,
  type RenderedSlotImages,
} from '../engine/photoboothRenderer';
import type {
  BoothSession,
  BoothSlotEntry,
  BoothSticker,
  BoothStickerKind,
  Member,
  PhotoboothAspect,
  PhotoboothFilter,
  PhotoboothLayout,
  RoomPhoto,
} from '../types/room';
import { formatShortDate } from '../utils/countdown';
import { soundEngine } from '../utils/sound';
import { shortCityName } from '../utils/timezones';
import { PixelIcon } from './PixelIcon';

interface PhotoboothModalProps {
  roomCode: string;
  roomName: string;
  members: Member[];
  onlineFriendNames?: string[];
  currentNickname: string;
  photos: RoomPhoto[];
  boothSession: BoothSession | null;
  syncedCountdownSignal?: {
    fromNickname: string;
    targetSlot: number;
    startAtMs: number;
    autoSeries?: boolean;
  } | null;
  friendLiveFrame?: { fromNickname: string; dataUrl: string; atMs: number } | null;
  syncedBanner?: string | null;
  /** Incoming remote slot image from a friend — merged directly into local slots to avoid race conditions */
  incomingRemoteSlot?: {
    slotIndex: number;
    dataUrl: string;
    fromNickname: string;
    half?: 'primary' | 'secondary';
    mode?: 'single' | 'split';
    receivedAt: number;
  } | null;
  onSaveBoothSession: (session: Omit<BoothSession, 'id' | 'updated_at'>) => Promise<void>;
  onClearBoothSession: () => Promise<void>;
  onTriggerSyncedCountdown?: (targetSlot: number, autoSeries?: boolean) => void;
  onBroadcastBoothSlot?: (payload: {
    slotIndex: number;
    dataUrl: string;
    half: 'primary' | 'secondary';
    mode: 'single' | 'split';
  }) => void;
  onSendLiveFrame?: (dataUrl: string) => void;
  onSavePhoto: (dataUrl: string, layout: string) => Promise<void>;
  onDeletePhoto: (id: string) => Promise<void>;
  onClose: () => void;
}

const STICKER_CHOICES: { kind: BoothStickerKind; label: string }[] = [
  { kind: 'heart', label: 'heart' },
  { kind: 'star', label: 'star' },
  { kind: 'sparkle', label: 'sparkle' },
  { kind: 'tape', label: 'tape' },
  { kind: 'flower', label: 'flower' },
  { kind: 'cat', label: 'cat' },
  { kind: 'date', label: 'date stamp' },
  { kind: 'cities', label: 'city stamp' },
];

function loadImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function resizeCapturedDataUrl(sourceCanvas: HTMLCanvasElement): string {
  // Compress to max 720px wide JPEG so shared session state stays fast and lightweight in Postgres/localStorage
  const maxW = 720;
  const scale = sourceCanvas.width > maxW ? maxW / sourceCanvas.width : 1;
  const out = document.createElement('canvas');
  out.width = Math.round(sourceCanvas.width * scale);
  out.height = Math.round(sourceCanvas.height * scale);
  const ctx = out.getContext('2d');
  if (!ctx) return sourceCanvas.toDataURL('image/jpeg', 0.82);
  ctx.drawImage(sourceCanvas, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.8);
}

export const PhotoboothModal: React.FC<PhotoboothModalProps> = ({
  roomCode,
  roomName,
  members,
  onlineFriendNames = [],
  currentNickname,
  photos,
  boothSession,
  syncedCountdownSignal,
  friendLiveFrame,
  syncedBanner,
  incomingRemoteSlot,
  onSaveBoothSession,
  onClearBoothSession,
  onTriggerSyncedCountdown,
  onBroadcastBoothSlot,
  onSendLiveFrame,
  onSavePhoto,
  onDeletePhoto,
  onClose,
}) => {
  // Props are already destructured above; we can use them directly.
  const [tab, setTab] = useState<'studio' | 'wall'>('studio');

  // Merge incoming remote slot (from another friend) into local slots state
  useEffect(() => {
    if (incomingRemoteSlot) {
      setSlots(prev => {
        const copy = [...prev];
        const i = incomingRemoteSlot.slotIndex;
        const slot = copy[i];
        // Update primary or secondary URL based on the half indicator
        if (incomingRemoteSlot.half === 'primary') {
          copy[i] = {
            ...slot,
            mode: incomingRemoteSlot.mode ?? slot.mode,
            primaryUrl: incomingRemoteSlot.dataUrl,
          };
        } else {
          copy[i] = {
            ...slot,
            mode: incomingRemoteSlot.mode ?? slot.mode,
            secondaryUrl: incomingRemoteSlot.dataUrl,
          };
        }
        return copy;
      });
    }
  }, [incomingRemoteSlot]);

  // Active shared session state (initialized from room's boothSession or cozy defaults)
  const [layout, setLayout] = useState<PhotoboothLayout>(boothSession?.layout ?? 'strip-4');
  const [aspect, setAspect] = useState<PhotoboothAspect>(boothSession?.aspect ?? 'strip');
  const [frame, setFrame] = useState<FrameStyleId>(boothSession?.frame ?? 'rose');
  const [filter, setFilter] = useState<PhotoboothFilter>(boothSession?.filter ?? 'natural');
  const [caption, setCaption] = useState<string>(
    boothSession?.caption ?? `${roomName} · nov 2026`
  );
  const [captionFont, setCaptionFont] = useState<CaptionFontId>(
    boothSession?.caption_font ?? 'hand'
  );
  const [slots, setSlots] = useState<BoothSlotEntry[]>(() =>
    boothSession?.slots?.length ? boothSession.slots : createEmptyBoothSlots(8)
  );
  const [stickers, setStickers] = useState<BoothSticker[]>(boothSession?.stickers ?? []);

  // Studio UI controls
  const slotCount = getSlotCount(layout);
  const [activeSlot, setActiveSlot] = useState(0);
  const [splitHalf, setSplitHalf] = useState<'primary' | 'secondary'>('primary');
  const [autoSnapWithFriend, setAutoSnapWithFriend] = useState(true);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [renderedSlots, setRenderedSlots] = useState<RenderedSlotImages[]>([]);

  // Camera & countdown
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedPassLink, setCopiedPassLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStickerRef = useRef<{ id: string } | null>(null);
  const lastRemoteSignalRef = useRef<number>(0);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const activeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      activeTimersRef.current.forEach((id) => window.clearTimeout(id));
      activeTimersRef.current = [];
    };
  }, []);

  const dims = useMemo(() => getCanvasDimensions(layout, aspect), [layout, aspect]);

  // Dual-city label built automatically from distinct member timezones
  const dualCityLabel = useMemo(() => {
    const cities = Array.from(
      new Set(members.map((m) => shortCityName(m.timezone).toUpperCase()).filter(Boolean))
    );
    if (cities.length >= 2) return `${cities[0]} × ${cities[1]}`;
    if (cities.length === 1) return `${cities[0]} × AFAR`;
    return 'NEAR × FAR';
  }, [members]);

  // Sync incoming remote boothSession updates into studio state
  useEffect(() => {
    if (!boothSession) return;
    setLayout(boothSession.layout);
    setAspect(boothSession.aspect);
    setFrame(boothSession.frame);
    setFilter(boothSession.filter);
    setCaption(boothSession.caption);
    setCaptionFont(boothSession.caption_font);
    setSlots(boothSession.slots.length ? boothSession.slots : createEmptyBoothSlots(8));
    setStickers(boothSession.stickers ?? []);
  }, [boothSession]);

  // Persist helper
  const persistSession = (
    overrides?: Partial<Omit<BoothSession, 'id' | 'room_code' | 'updated_by' | 'updated_at'>>
  ) => {
    void onSaveBoothSession({
      room_code: roomCode,
      layout: overrides?.layout ?? layout,
      aspect: overrides?.aspect ?? aspect,
      frame: overrides?.frame ?? frame,
      filter: overrides?.filter ?? filter,
      caption: overrides?.caption ?? caption,
      caption_font: overrides?.caption_font ?? captionFont,
      slots: overrides?.slots ?? slots,
      stickers: overrides?.stickers ?? stickers,
      updated_by: currentNickname,
    });
  };

  // Stop webcam stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Load Image elements whenever slots change
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      slots.slice(0, slotCount).map(async (entry) => ({
        mode: entry.mode,
        primary: await loadImage(entry.primaryUrl),
        secondary: entry.mode === 'split' ? await loadImage(entry.secondaryUrl) : null,
      }))
    ).then((loaded) => {
      if (!cancelled) setRenderedSlots(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [slots, slotCount]);

  // Redraw preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderPhotoboothCanvas(
      ctx,
      dims.width,
      dims.height,
      {
        layout,
        aspect,
        frame,
        filter,
        caption,
        captionFont,
        slots: renderedSlots,
        stickers,
        selectedStickerId,
        activeSlotIndex: activeSlot,
      },
      false
    );
  }, [
    dims,
    layout,
    aspect,
    frame,
    filter,
    caption,
    captionFont,
    renderedSlots,
    stickers,
    selectedStickerId,
    activeSlot,
  ]);

  // Stream compact preview frames to friends (throttled to reduce bandwidth & lag)
  useEffect(() => {
    if (!cameraOn || !onSendLiveFrame) return;
    // 500 ms interval balances freshness and network load
    const id = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || !video.videoWidth || !video.videoHeight) return;
      const thumbW = 168;
      const thumbH = Math.round((video.videoHeight / video.videoWidth) * thumbW);
      const c = document.createElement('canvas');
      c.width = thumbW;
      c.height = thumbH;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      if (mirrored) {
        ctx.translate(thumbW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, thumbW, thumbH);
      // lower quality JPEG for faster transmission
      onSendLiveFrame(c.toDataURL('image/jpeg', 0.5));
    }, 500);
    return () => window.clearInterval(id);
  }, [cameraOn, mirrored, onSendLiveFrame]);

  // Respond to remote synced countdown when autoSnapWithFriend + cameraOn are active
  useEffect(() => {
    if (!syncedCountdownSignal) return;
    if (syncedCountdownSignal.startAtMs === lastRemoteSignalRef.current) return;
    lastRemoteSignalRef.current = syncedCountdownSignal.startAtMs;
    if (!autoSnapWithFriend || !cameraOn || countdown !== null) return;
    if (syncedCountdownSignal.autoSeries) {
      runSyncedAutoSeries(syncedCountdownSignal.targetSlot, false, 'secondary');
    } else {
      runCountdownAndCapture(syncedCountdownSignal.targetSlot, false, 'secondary');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncedCountdownSignal]);

  async function startCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('camera is not supported in this browser — upload photos instead!');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError('camera permission denied or unavailable — you can still upload photos!');
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOn]);

  function writeImageToSlot(
    slotIdx: number,
    dataUrl: string,
    halfOverride?: 'primary' | 'secondary',
    advanceCursor = true
  ) {
    const baseSlots = slotsRef.current;
    let usedSide: 'primary' | 'secondary' = halfOverride ?? splitHalf;
    let finalMode: 'single' | 'split' = 'single';

    const nextSlots = baseSlots.map((entry, idx) => {
      if (idx !== slotIdx) return entry;
      finalMode = entry.mode;
      if (entry.mode === 'split') {
        const side = halfOverride ?? splitHalf;
        usedSide = side;
        return side === 'secondary'
          ? { ...entry, secondaryUrl: dataUrl, secondaryBy: currentNickname }
          : { ...entry, primaryUrl: dataUrl, primaryBy: currentNickname };
      }
      usedSide = 'primary';
      return { ...entry, primaryUrl: dataUrl, primaryBy: currentNickname };
    });

    slotsRef.current = nextSlots;
    setSlots(nextSlots);
    persistSession({ slots: nextSlots });
    onBroadcastBoothSlot?.({
      slotIndex: slotIdx,
      dataUrl,
      half: usedSide,
      mode: finalMode,
    });

    if (!advanceCursor) return;

    const currentEntry = nextSlots[slotIdx];
    if (currentEntry.mode === 'split') {
      if (usedSide === 'primary' && !currentEntry.secondaryUrl && onlineFriendNames.length === 0) {
        setSplitHalf('secondary');
      } else {
        setActiveSlot((slotIdx + 1) % slotCount);
        setSplitHalf('primary');
      }
    } else {
      setActiveSlot((slotIdx + 1) % slotCount);
    }
  }

  function setAllSlotsMode(mode: 'single' | 'split') {
    const nextSlots = slotsRef.current.map((entry) => ({ ...entry, mode }));
    slotsRef.current = nextSlots;
    setSlots(nextSlots);
    setSplitHalf('primary');
    persistSession({ slots: nextSlots });
    soundEngine.rotate();
  }

  function captureFromVideo(
    slotIdx = activeSlot,
    halfOverride?: 'primary' | 'secondary',
    advanceCursor = true
  ) {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const snap = document.createElement('canvas');
    snap.width = video.videoWidth;
    snap.height = video.videoHeight;
    const sCtx = snap.getContext('2d');
    if (!sCtx) return;

    if (mirrored) {
      sCtx.translate(snap.width, 0);
      sCtx.scale(-1, 1);
    }
    sCtx.drawImage(video, 0, 0, snap.width, snap.height);
    const dataUrl = resizeCapturedDataUrl(snap);
    soundEngine.place();
    writeImageToSlot(slotIdx, dataUrl, halfOverride, advanceCursor);
  }

  function runCountdownAndCapture(
    targetIdx: number,
    broadcast: boolean,
    halfOverride?: 'primary' | 'secondary',
    onComplete?: () => void
  ) {
    if (!cameraOn || countdown !== null) return;
    if (broadcast && onTriggerSyncedCountdown) {
      onTriggerSyncedCountdown(targetIdx, false);
    }
    setActiveSlot(targetIdx);
    setCountdown(3);
    soundEngine.click();
    let val = 3;
    const timer = window.setInterval(() => {
      val -= 1;
      if (val > 0) {
        soundEngine.click();
        setCountdown(val);
      } else {
        window.clearInterval(timer);
        setCountdown(null);
        captureFromVideo(targetIdx, halfOverride, !onComplete);
        onComplete?.();
      }
    }, 850);
  }

  function runSyncedAutoSeries(
    startIdx = 0,
    broadcast = true,
    halfOverride?: 'primary' | 'secondary'
  ) {
    if (!cameraOn || countdown !== null) return;
    if (broadcast) {
      // Automatically switch strip slots to 2-in-1 split if not already, so both friends fit side by side
      if (slotsRef.current.slice(0, slotCount).every((s) => s.mode === 'single')) {
        setAllSlotsMode('split');
      }
      onTriggerSyncedCountdown?.(startIdx, true);
    }
    const shots = Math.min(4, slotCount);
    const runShot = (step: number) => {
      const idx = (startIdx + step) % slotCount;
      setActiveSlot(idx);
      setCountdown(3);
      soundEngine.click();
      let val = 3;
      const intervalId = window.setInterval(() => {
        val -= 1;
        if (val > 0) {
          soundEngine.click();
          setCountdown(val);
        } else {
          window.clearInterval(intervalId);
          setCountdown(null);
          captureFromVideo(idx, halfOverride, false);
          if (step + 1 < shots) {
            const nextTid = window.setTimeout(() => runShot(step + 1), 700);
            activeTimersRef.current.push(nextTid);
          } else {
            setActiveSlot((startIdx + shots) % slotCount);
          }
        }
      }, 850);
    };
    runShot(0);
  }

  function handleUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    Promise.all(
      files.slice(0, slotCount).map(
        (file) =>
          new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result !== 'string') return resolve(null);
              const img = new Image();
              img.onload = () => {
                const c = document.createElement('canvas');
                const maxW = 720;
                const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
                c.width = Math.round(img.naturalWidth * scale);
                c.height = Math.round(img.naturalHeight * scale);
                const ctx = c.getContext('2d');
                if (!ctx) return resolve(reader.result as string);
                ctx.drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/jpeg', 0.82));
              };
              img.onerror = () => resolve(null);
              img.src = reader.result;
            };
            reader.readAsDataURL(file);
          })
      )
    ).then((urls) => {
      const nextSlots = [...slots];
      urls.forEach((url, offset) => {
        if (!url) return;
        const targetIdx = (activeSlot + offset) % slotCount;
        const entry = nextSlots[targetIdx];
        if (entry.mode === 'split') {
          nextSlots[targetIdx] =
            splitHalf === 'secondary'
              ? { ...entry, secondaryUrl: url, secondaryBy: currentNickname }
              : { ...entry, primaryUrl: url, primaryBy: currentNickname };
        } else {
          nextSlots[targetIdx] = { ...entry, primaryUrl: url, primaryBy: currentNickname };
        }
      });
      setSlots(nextSlots);
      persistSession({ slots: nextSlots });
      soundEngine.place();
    });

    e.target.value = '';
  }

  function toggleActiveSlotSplitMode() {
    const nextSlots = slots.map((entry, idx) =>
      idx === activeSlot
        ? { ...entry, mode: (entry.mode === 'split' ? 'single' : 'split') as 'single' | 'split' }
        : entry
    );
    setSlots(nextSlots);
    persistSession({ slots: nextSlots });
    soundEngine.rotate();
  }

  function clearActiveSlot() {
    const nextSlots = slots.map((entry, idx) =>
      idx === activeSlot
        ? { ...entry, primaryUrl: null, primaryBy: undefined, secondaryUrl: null, secondaryBy: undefined }
        : entry
    );
    setSlots(nextSlots);
    persistSession({ slots: nextSlots });
    soundEngine.remove();
  }

  function addSticker(kind: BoothStickerKind) {
    soundEngine.place();
    const todayStamp = new Date()
      .toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
      .toUpperCase();
    const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextSticker: BoothSticker = {
      id,
      kind,
      x: 0.5 + (Math.random() - 0.5) * 0.25,
      y: 0.45 + (Math.random() - 0.5) * 0.25,
      scale: 1,
      rotation: 0,
      label: kind === 'date' ? todayStamp : kind === 'cities' ? dualCityLabel : undefined,
    };
    const nextStickers = [...stickers, nextSticker];
    setStickers(nextStickers);
    setSelectedStickerId(id);
    persistSession({ stickers: nextStickers });
  }

  function updateSelectedSticker(patch: Partial<BoothSticker>) {
    if (!selectedStickerId) return;
    const nextStickers = stickers.map((s) =>
      s.id === selectedStickerId ? { ...s, ...patch } : s
    );
    setStickers(nextStickers);
    persistSession({ stickers: nextStickers });
  }

  function deleteSelectedSticker() {
    if (!selectedStickerId) return;
    soundEngine.remove();
    const nextStickers = stickers.filter((s) => s.id !== selectedStickerId);
    setStickers(nextStickers);
    setSelectedStickerId(null);
    persistSession({ stickers: nextStickers });
  }

  function getNormalizedPointer(e: React.PointerEvent<HTMLCanvasElement>): { nx: number; ny: number } {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      nx: Math.max(0.04, Math.min(0.96, (e.clientX - rect.left) / (rect.width || 1))),
      ny: Math.max(0.04, Math.min(0.96, (e.clientY - rect.top) / (rect.height || 1))),
    };
  }

  function handleCanvasPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const { nx, ny } = getNormalizedPointer(e);
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      const dx = (nx - s.x) * dims.width;
      const dy = (ny - s.y) * dims.height;
      const hitRadius = (s.kind === 'cities' ? 68 : s.kind === 'date' || s.kind === 'tape' ? 42 : 28) * s.scale;
      if (Math.abs(dx) <= hitRadius && Math.abs(dy) <= hitRadius) {
        setSelectedStickerId(s.id);
        dragStickerRef.current = { id: s.id };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    setSelectedStickerId(null);
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragStickerRef.current) return;
    const { nx, ny } = getNormalizedPointer(e);
    const id = dragStickerRef.current.id;
    setStickers((prev) => prev.map((s) => (s.id === id ? { ...s, x: nx, y: ny } : s)));
  }

  function handleCanvasPointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!dragStickerRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStickerRef.current = null;
    persistSession();
  }

  function buildExportDataUrl(format: 'png' | 'jpeg' = 'png'): string {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = dims.width * 2;
    exportCanvas.height = dims.height * 2;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return '';
    ctx.scale(2, 2);
    renderPhotoboothCanvas(
      ctx,
      dims.width,
      dims.height,
      {
        layout,
        aspect,
        frame,
        filter,
        caption,
        captionFont,
        slots: renderedSlots,
        stickers,
      },
      true
    );
    return format === 'jpeg'
      ? exportCanvas.toDataURL('image/jpeg', 0.85)
      : exportCanvas.toDataURL('image/png');
  }

  function handleDownloadPng() {
    const url = buildExportDataUrl('png');
    if (!url) return;
    soundEngine.seal();
    const a = document.createElement('a');
    a.href = url;
    a.download = `snuggle-room-${layout}.png`;
    a.click();
  }

  async function handleSaveToWall() {
    setSaving(true);
    try {
      const url = buildExportDataUrl('jpeg');
      await onSavePhoto(url, `${layout} · ${aspect}`);
      soundEngine.seal();
      setTab('wall');
    } finally {
      setSaving(false);
    }
  }

  async function handleStartNewStrip() {
    const freshSlots = createEmptyBoothSlots(8);
    setSlots(freshSlots);
    setStickers([]);
    setSelectedStickerId(null);
    setActiveSlot(0);
    setSplitHalf('primary');
    soundEngine.rotate();
    await onClearBoothSession();
  }

  async function handleCopyPassLink() {
    const url = `${window.location.origin}/room/${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPassLink(true);
      soundEngine.click();
      window.setTimeout(() => setCopiedPassLink(false), 2200);
    } catch {
      // ignore
    }
  }

  const selectedSticker = stickers.find((s) => s.id === selectedStickerId) ?? null;
  const currentEntry = slots[activeSlot] ?? { mode: 'single', primaryUrl: null };
  const filledCount = slots
    .slice(0, slotCount)
    .filter((s) => (s.mode === 'split' ? Boolean(s.primaryUrl && s.secondaryUrl) : Boolean(s.primaryUrl)))
    .length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-booth" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title inline-icon-text">
              <PixelIcon name="camera" size={22} /> together photobooth
            </h2>
            <p className="modal-subtitle">
              take turns across timezones or shoot split-frame poses together on the same strip
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="booth-top-bar">
          <div className="modal-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab-pill ${tab === 'studio' ? 'is-active' : ''}`}
              onClick={() => setTab('studio')}
            >
              booth studio ({filledCount}/{slotCount})
            </button>
            <button
              type="button"
              className={`tab-pill ${tab === 'wall' ? 'is-active' : ''}`}
              onClick={() => setTab('wall')}
            >
              photo wall ({photos.length})
            </button>
          </div>

          {tab === 'studio' && (
            <div className="booth-top-actions">
              <button
                type="button"
                className="btn-ghost-xs"
                onClick={() => void handleCopyPassLink()}
                title="copy room link so your friend can fill the remaining slots"
              >
                {copiedPassLink ? 'copied link!' : 'pass booth to friend'}
              </button>
              <button
                type="button"
                className="btn-ghost-xs"
                onClick={() => void handleStartNewStrip()}
              >
                new strip
              </button>
            </div>
          )}
        </div>

        {tab === 'studio' ? (
          <div className="booth-grid" style={{ marginTop: 12 }}>
            {/* Left: Live Strip Preview */}
            <div className="booth-preview-col">
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                className="booth-canvas"
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
              />

              {selectedSticker && (
                <div className="sticker-controls-bar">
                  <span>sticker: {selectedSticker.kind}</span>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() =>
                      updateSelectedSticker({ scale: Math.max(0.5, selectedSticker.scale - 0.15) })
                    }
                  >
                    - size
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() =>
                      updateSelectedSticker({ scale: Math.min(2.2, selectedSticker.scale + 0.15) })
                    }
                  >
                    + size
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() =>
                      updateSelectedSticker({ rotation: selectedSticker.rotation - 0.25 })
                    }
                  >
                    ↺
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() =>
                      updateSelectedSticker({ rotation: selectedSticker.rotation + 0.25 })
                    }
                  >
                    ↻
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={deleteSelectedSticker}
                  >
                    delete
                  </button>
                </div>
              )}
            </div>

            {/* Right: Controls */}
            <div className="booth-controls-col">
              <section className="booth-section">
                <div className="booth-section-title">1. layout, ratio &amp; frame</div>
                <div className="preset-chips">
                  {(
                    [
                      ['strip-4', '4-cut strip'],
                      ['strip-8', '8-cut double'],
                      ['grid-2x2', '2x2 grid'],
                      ['postcard-4x6', '4x6 postcard'],
                    ] as [PhotoboothLayout, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`preset-chip ${layout === id ? 'is-selected' : ''}`}
                      onClick={() => {
                        const nextAspect: PhotoboothAspect =
                          id === 'grid-2x2' ? '1:1' : id === 'postcard-4x6' ? '4:6' : 'strip';
                        setLayout(id);
                        setAspect(nextAspect);
                        persistSession({ layout: id, aspect: nextAspect });
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="preset-chips" style={{ marginTop: 6 }}>
                  {(['strip', '4:6', '1:1', '3:4'] as PhotoboothAspect[]).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      className={`preset-chip ${aspect === ar ? 'is-selected' : ''}`}
                      onClick={() => {
                        setAspect(ar);
                        persistSession({ aspect: ar });
                      }}
                    >
                      {ar}
                    </button>
                  ))}
                </div>

                <div className="booth-row-2" style={{ marginTop: 8 }}>
                  <select
                    className="cozy-input"
                    value={frame}
                    onChange={(e) => {
                      const next = e.target.value as FrameStyleId;
                      setFrame(next);
                      persistSession({ frame: next });
                    }}
                    aria-label="frame style"
                  >
                    <option value="rose">frame: pastel rose</option>
                    <option value="lavender">frame: dreamy lilac</option>
                    <option value="cream">frame: cream paper</option>
                    <option value="peach">frame: warm peach</option>
                    <option value="olive">frame: olive sage</option>
                    <option value="cocoa">frame: dark cocoa</option>
                    <option value="check">frame: gingham check</option>
                  </select>

                  <select
                    className="cozy-input"
                    value={filter}
                    onChange={(e) => {
                      const next = e.target.value as PhotoboothFilter;
                      setFilter(next);
                      persistSession({ filter: next });
                    }}
                    aria-label="photo filter"
                  >
                    <option value="natural">filter: natural</option>
                    <option value="warm">filter: warm film</option>
                    <option value="peach">filter: peach glow</option>
                    <option value="bw">filter: cozy b&amp;w</option>
                  </select>
                </div>
              </section>

              <section className="booth-section">
                <div className="booth-section-head">
                  <div className="booth-section-title" style={{ marginBottom: 0 }}>
                    2. shoot slot #{activeSlot + 1} ({currentEntry.mode === 'split' ? '2-in-1 together' : 'single'})
                  </div>
                  <div className="booth-slot-toggles">
                    <button
                      type="button"
                      className={`preset-chip ${slots.slice(0, slotCount).every((s) => s.mode === 'split') ? 'is-selected' : ''}`}
                      onClick={() =>
                        setAllSlotsMode(
                          slots.slice(0, slotCount).every((s) => s.mode === 'split') ? 'single' : 'split'
                        )
                      }
                      title="set every frame on this strip for you + friend side-by-side"
                    >
                      {slots.slice(0, slotCount).every((s) => s.mode === 'split')
                        ? 'all 2-in-1: on'
                        : 'all frames 2-in-1'}
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${currentEntry.mode === 'split' ? 'is-selected' : ''}`}
                      onClick={toggleActiveSlotSplitMode}
                      title="toggle split frame for this slot"
                    >
                      {currentEntry.mode === 'split' ? 'split: on' : 'split slot'}
                    </button>
                    {(currentEntry.primaryUrl || currentEntry.secondaryUrl) && (
                      <button type="button" className="btn-ghost-xs" onClick={clearActiveSlot}>
                        clear
                      </button>
                    )}
                  </div>
                </div>

                <div className="friends-status-row">
                  <span className={`friends-online-pill ${onlineFriendNames.length > 0 ? 'is-live' : ''}`}>
                    {onlineFriendNames.length > 0
                      ? `with ${onlineFriendNames.join(', ')} live in booth`
                      : 'alone right now · use 2-in-1 or share link so a friend joins live'}
                  </span>
                </div>

                {syncedBanner && <div className="synced-booth-banner">{syncedBanner}</div>}

                {/* Slot pills showing who took each slot */}
                <div className="slot-pills">
                  {Array.from({ length: slotCount }, (_, idx) => {
                    const entry = slots[idx] ?? { mode: 'single', primaryUrl: null };
                    const hasPhoto = Boolean(entry.primaryUrl || entry.secondaryUrl);
                    const tag =
                      entry.mode === 'split'
                        ? `${entry.primaryBy ?? '?'}+${entry.secondaryBy ?? '?'}`
                        : entry.primaryBy ?? 'open';
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`slot-pill ${activeSlot === idx ? 'is-active' : ''} ${
                          hasPhoto ? 'is-filled' : ''
                        }`}
                        onClick={() => setActiveSlot(idx)}
                      >
                        #{idx + 1} · {tag}
                      </button>
                    );
                  })}
                </div>

                {currentEntry.mode === 'split' && (
                  <div className="split-half-bar">
                    <span>shoot side:</span>
                    <button
                      type="button"
                      className={`preset-chip ${splitHalf === 'primary' ? 'is-selected' : ''}`}
                      onClick={() => setSplitHalf('primary')}
                    >
                      left ({currentEntry.primaryBy ?? 'you'})
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${splitHalf === 'secondary' ? 'is-selected' : ''}`}
                      onClick={() => setSplitHalf('secondary')}
                    >
                      right ({currentEntry.secondaryBy ?? 'friend'})
                    </button>
                  </div>
                )}

                {cameraOn && (
                  <div className={`camera-box ${friendLiveFrame ? 'is-together-live' : ''}`}>
                    <div className="camera-pane">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`camera-video ${mirrored ? 'is-mirrored' : ''}`}
                      />
                      <span className="camera-name-tag">{currentNickname}</span>
                    </div>
                    {friendLiveFrame && (
                      <div className="camera-pane camera-friend-pane">
                        <img
                          src={friendLiveFrame.dataUrl}
                          alt={friendLiveFrame.fromNickname}
                          className="camera-video"
                        />
                        <span className="camera-name-tag is-friend">
                          {friendLiveFrame.fromNickname} · live
                        </span>
                      </div>
                    )}
                    {countdown !== null && <div className="countdown-overlay">{countdown}</div>}
                  </div>
                )}

                {cameraError && <p className="error-text">{cameraError}</p>}

                <div className="booth-btn-row">
                  {!cameraOn ? (
                    <button type="button" className="btn-secondary" onClick={() => void startCamera()}>
                      open camera
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() =>
                          runCountdownAndCapture(
                            activeSlot,
                            true,
                            currentEntry.mode === 'split' ? splitHalf : undefined
                          )
                        }
                        disabled={countdown !== null}
                      >
                        {countdown !== null ? `snapping ${countdown}...` : 'synced 3s snap'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => runSyncedAutoSeries(0, true, 'primary')}
                        disabled={countdown !== null}
                        title="shoots 4 synced poses in a row with your friend into 2-in-1 frames"
                      >
                        4-shot strip together
                      </button>
                      <button
                        type="button"
                        className="btn-ghost-xs"
                        onClick={() => setMirrored((m) => !m)}
                      >
                        mirror
                      </button>
                      <button type="button" className="btn-ghost-xs" onClick={stopCamera}>
                        stop cam
                      </button>
                    </>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={handleUploadFiles}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    upload photo(s)
                  </button>
                </div>

                {cameraOn && (
                  <label className="auto-snap-check">
                    <input
                      type="checkbox"
                      checked={autoSnapWithFriend}
                      onChange={(e) => setAutoSnapWithFriend(e.target.checked)}
                    />
                    <span>auto-snap together when a friend starts a synced 3s countdown</span>
                  </label>
                )}
              </section>

              <section className="booth-section">
                <div className="booth-section-title">3. stickers &amp; caption</div>
                <div className="preset-chips">
                  {STICKER_CHOICES.map((st) => (
                    <button
                      key={st.kind}
                      type="button"
                      className="preset-chip"
                      onClick={() => addSticker(st.kind)}
                    >
                      + {st.label}
                    </button>
                  ))}
                </div>

                <div className="booth-row-2" style={{ marginTop: 8 }}>
                  <input
                    type="text"
                    className="cozy-input"
                    placeholder="nov 2026, chennai x london"
                    maxLength={40}
                    value={caption}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCaption(val);
                      persistSession({ caption: val });
                    }}
                  />
                  <select
                    className="cozy-input"
                    value={captionFont}
                    onChange={(e) => {
                      const next = e.target.value as CaptionFontId;
                      setCaptionFont(next);
                      persistSession({ caption_font: next });
                    }}
                    aria-label="caption font"
                  >
                    <option value="hand">font: handwritten</option>
                    <option value="pixel">font: pixel</option>
                    <option value="clean">font: clean</option>
                  </select>
                </div>
              </section>

              <div className="booth-export-row">
                <button type="button" className="btn-secondary" onClick={handleDownloadPng}>
                  download png
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void handleSaveToWall()}
                  disabled={saving}
                >
                  {saving ? 'pinning...' : 'save to photo wall'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="photo-wall-grid">
            {photos.length === 0 ? (
              <div className="empty-box" style={{ gridColumn: '1 / -1' }}>
                <p>no photo strips on the wall yet — snap or upload your first one!</p>
                <button type="button" className="btn-primary" onClick={() => setTab('studio')}>
                  open booth studio
                </button>
              </div>
            ) : (
              photos.map((p) => (
                <div key={p.id} className="wall-photo-card">
                  <img src={p.storage_path} alt={p.layout} className="wall-photo-img" />
                  <div className="wall-photo-foot">
                    <span>
                      {p.layout} · {formatShortDate(p.created_at)}
                    </span>
                    <div className="wall-photo-actions">
                      <a
                        href={p.storage_path}
                        download={`snuggle-room-${p.id.slice(0, 6)}.jpg`}
                        className="btn-ghost-xs"
                      >
                        save
                      </a>
                      <button
                        type="button"
                        className="btn-ghost-xs"
                        onClick={() => void onDeletePhoto(p.id)}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
