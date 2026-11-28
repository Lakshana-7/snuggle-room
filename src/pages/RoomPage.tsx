import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AudioPopover } from '../components/AudioPopover';
import { BucketListModal } from '../components/BucketListModal';
import { CapsuleModal } from '../components/CapsuleModal';
import { ClockStrip } from '../components/ClockStrip';
import { DrawingCanvasModal } from '../components/DrawingCanvasModal';
import { FurnitureTray } from '../components/FurnitureTray';
import { HangoutModal } from '../components/HangoutModal';
import { JigsawModal } from '../components/JigsawModal';
import { JoinRoomModal } from '../components/JoinRoomModal';
import { LettersModal } from '../components/LettersModal';
import { ObjectFeatureModal } from '../components/ObjectFeatureModal';
import { PhotoboothModal } from '../components/PhotoboothModal';
import { PixelIcon } from '../components/PixelIcon';
import { Room3DCanvas } from '../components/Room3DCanvas';
import { RoomGuideModal } from '../components/RoomGuideModal';
import { RoomStyleModal } from '../components/RoomStyleModal';
import { TimeZoneClocksModal } from '../components/TimeZoneClocksModal';
import { GRID_SIZE, OBJECT_CATALOG } from '../data/catalog';
import { getObjectHalfExtents } from '../engine/furniture3D';
import {
  addBucketItem,
  addCanvasStroke,
  addRoomObject,
  clearBoothSession,
  clearCanvasStrokes,
  connectRoomSignals,
  createCapsule,
  createLetter,
  createLocalRoomWithCode,
  deleteBucketItem,
  deleteRoomObject,
  deleteRoomPhoto,
  fetchCapsules,
  fetchLetters,
  getStoredMemberId,
  joinRoomAsMember,
  loadRoom,
  renameRoom,
  saveBoothSession,
  savePuzzleGame,
  saveRecentRoom,
  saveRoomPhoto,
  subscribeToRoom,
  toggleBucketItem,
  undoLastCanvasStroke,
  updateMemberProfile,
  updateRoomHangoutUrl,
  updateRoomObject,
  updateRoomStyle,
  type RoomSignalHandle,
} from '../lib/roomService';
import { isSupabaseConfigured } from '../lib/supabase';
import type {
  AvatarId,
  BoothSession,
  BucketItem,
  CanvasStroke,
  CanvasStrokeData,
  Capsule,
  Letter,
  LightingMode,
  Member,
  ObjectType,
  PuzzleGame,
  Room,
  RoomObject,
  RoomPhoto,
  RoomStyleConfig,
} from '../types/room';
import { soundEngine } from '../utils/sound';
import { getHourInZone, getTimeOfDayPeriod } from '../utils/timezones';

const LIGHTING_CYCLE: LightingMode[] = ['auto', 'day', 'golden', 'night'];

export const RoomPage: React.FC = () => {
  const { code: rawCode = '' } = useParams<{ code: string }>();
  const roomCode = rawCode.trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [objects, setObjects] = useState<RoomObject[]>([]);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [bucketItems, setBucketItems] = useState<BucketItem[]>([]);
  const [photos, setPhotos] = useState<RoomPhoto[]>([]);
  const [strokes, setStrokes] = useState<CanvasStroke[]>([]);
  const [puzzle, setPuzzle] = useState<PuzzleGame | null>(null);
  const [currentMemberId, setCurrentMemberId] = useState<string | null>(() =>
    roomCode ? getStoredMemberId(roomCode) : null
  );

  // Room name inline editing
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  // Modes & modals
  const [decorateMode, setDecorateMode] = useState(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [pendingPlaceType, setPendingPlaceType] = useState<ObjectType | null>(null);

  const [showClocks, setShowClocks] = useState(false);
  const [showLetters, setShowLetters] = useState(false);
  const [showCapsules, setShowCapsules] = useState(false);
  const [showBucketList, setShowBucketList] = useState(false);
  const [showPhotobooth, setShowPhotobooth] = useState(false);
  const [showHangout, setShowHangout] = useState(false);
  const [showDrawing, setShowDrawing] = useState(false);
  const [showJigsaw, setShowJigsaw] = useState(false);
  const [showStyleModal, setShowStyleModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showAudio, setShowAudio] = useState(false);
  const [inspectedObject, setInspectedObject] = useState<RoomObject | null>(null);

  // Audio state
  const [musicPlaying, setMusicPlaying] = useState(() => soundEngine.musicPlaying);
  const [rainEnabled, setRainEnabled] = useState(() => soundEngine.rainEnabled);
  const [sfxEnabled, setSfxEnabled] = useState(() => soundEngine.sfxEnabled);
  const [volume, setVolume] = useState(() => soundEngine.volume);

  const [lightingMode, setLightingMode] = useState<LightingMode>('auto');
  const [lightsOn, setLightsOn] = useState(true);
  const [catPurrUntil, setCatPurrUntil] = useState(0);
  const [catMoodIdx, setCatMoodIdx] = useState(0);
  const [onlineMemberIds, setOnlineMemberIds] = useState<string[]>([]);
  const [boothSession, setBoothSession] = useState<BoothSession | null>(null);
  const [syncedCountdownSignal, setSyncedCountdownSignal] = useState<{
    fromNickname: string;
    targetSlot: number;
    startAtMs: number;
    autoSeries?: boolean;
  } | null>(null);
  const [friendLiveFrame, setFriendLiveFrame] = useState<{
    fromNickname: string;
    dataUrl: string;
    atMs: number;
  } | null>(null);
  const [syncedBoothBanner, setSyncedBoothBanner] = useState<string | null>(null);
  const signalRef = useRef<RoomSignalHandle | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Clear stale remote friend live camera frame after 3s of silence
  useEffect(() => {
    if (!friendLiveFrame) return;
    const t = window.setTimeout(() => {
      setFriendLiveFrame((cur) => (cur && Date.now() - cur.atMs >= 2900 ? null : cur));
    }, 3000);
    return () => window.clearTimeout(t);
  }, [friendLiveFrame]);

  // Live clock tick every 15s
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Load room data & subscribe to realtime updates
  useEffect(() => {
    if (!roomCode) return;
    let active = true;
    setLoading(true);
    setNotFound(false);
    setLoadError(null);

    loadRoom(roomCode)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        setRoom(data.room);
        setDraftName(data.room.name);
        setMembers(data.members);
        setObjects(data.objects);
        setLetters(data.letters);
        setCapsules(data.capsules);
        setBucketItems(data.bucketItems);
        setPhotos(data.photos);
        setStrokes(data.strokes);
        setPuzzle(data.puzzle);
        setBoothSession(data.boothSession);
        const storedId = getStoredMemberId(roomCode);
        const validMember = data.members.find((m) => m.id === storedId);
        setCurrentMemberId(validMember ? validMember.id : null);
        saveRecentRoom({
          code: data.room.code,
          name: data.room.name,
          nickname: validMember?.nickname,
          lastVisited: new Date().toISOString(),
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'failed to load room');
        setLoading(false);
      });

    const unsub = subscribeToRoom(roomCode, {
      onRoomChange: (nextRoom) => setRoom(nextRoom),
      onObjectsChange: (nextObjs) => setObjects(nextObjs),
      onMembersChange: (nextMembers) => setMembers(nextMembers),
      onLettersChange: (nextLetters) => setLetters(nextLetters),
      onCapsulesChange: (nextCapsules) => setCapsules(nextCapsules),
      onBucketItemsChange: (nextItems) => setBucketItems(nextItems),
      onPhotosChange: (nextPhotos) => setPhotos(nextPhotos),
      onStrokesChange: (nextStrokes) => setStrokes(nextStrokes),
      onPuzzleChange: (nextPuzzle) => setPuzzle(nextPuzzle),
      onBoothSessionChange: (nextSession) => setBoothSession(nextSession),
    });

    return () => {
      active = false;
      unsub();
    };
  }, [roomCode]);

  const currentMember = useMemo(
    () => members.find((m) => m.id === currentMemberId) ?? null,
    [members, currentMemberId]
  );

  const effectivePeriod: Exclude<LightingMode, 'auto'> = useMemo(() => {
    if (lightingMode !== 'auto') return lightingMode;
    const tz = currentMember?.timezone;
    const hour = tz ? getHourInZone(now, tz) : now.getHours();
    return getTimeOfDayPeriod(hour);
  }, [lightingMode, currentMember, now]);

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedObjectId) ?? null,
    [objects, selectedObjectId]
  );

  const unlockedLettersCount = useMemo(() => letters.filter((l) => l.is_unlocked).length, [letters]);
  const openBucketCount = useMemo(() => bucketItems.filter((b) => !b.done).length, [bucketItems]);

  // Connect live presence, wave, and synced photobooth signals
  useEffect(() => {
    if (!roomCode) return;
    const handle = connectRoomSignals(roomCode, currentMemberId, {
      onOnlineMembersChange: (ids) => setOnlineMemberIds(ids),
      onWave: (from) => {
        soundEngine.seal();
        showToast(`${from} waved hello!`);
      },
      onBoothCountdown: (payload) => {
        soundEngine.click();
        setSyncedCountdownSignal(payload);
        setSyncedBoothBanner(
          payload.autoSeries
            ? `${payload.fromNickname} started a synced 4-shot strip together!`
            : `${payload.fromNickname} started a synced 3s countdown for slot #${payload.targetSlot + 1}!`
        );
      },
      onBoothSlot: (payload) => {
        setBoothSession((prev) => {
          if (!prev) return prev;
          const nextSlots = [...prev.slots];
          const existing = nextSlots[payload.slotIndex] ?? {
            mode: payload.mode ?? 'single',
            primaryUrl: null,
          };
          const nextMode = payload.mode ?? existing.mode;
          nextSlots[payload.slotIndex] =
            nextMode === 'split' && payload.half === 'secondary'
              ? {
                  ...existing,
                  mode: 'split',
                  secondaryUrl: payload.dataUrl,
                  secondaryBy: payload.fromNickname,
                }
              : {
                  ...existing,
                  mode: nextMode,
                  primaryUrl: payload.dataUrl,
                  primaryBy: payload.fromNickname,
                };
          return { ...prev, slots: nextSlots };
        });
      },
      onBoothLiveFrame: (payload) => {
        if (payload.fromNickname && payload.fromNickname !== currentMember?.nickname) {
          setFriendLiveFrame({ ...payload, atMs: Date.now() });
        }
      },
    });
    signalRef.current = handle;
    return () => {
      handle.dispose();
      signalRef.current = null;
    };
  }, [roomCode, currentMemberId, showToast]);

  const handleSetAngle = useCallback(
    async (targetAngleOrWallStep: number, isDelta = false) => {
      if (!selectedObject) return;
      const meta = OBJECT_CATALOG[selectedObject.type];

      if (meta.kind === 'wall') {
        const nextRot = ((Math.round(selectedObject.rotation) + 1) % 4 + 4) % 4;
        const clampedX = Math.max(0, Math.min(GRID_SIZE - meta.width, selectedObject.x));
        soundEngine.rotate();
        setObjects((prev) =>
          prev.map((o) =>
            o.id === selectedObject.id ? { ...o, x: clampedX, rotation: nextRot } : o
          )
        );
        await updateRoomObject(roomCode, selectedObject.id, { x: clampedX, rotation: nextRot });
        return;
      }

      const curDeg = selectedObject.rotation === 1 ? 90 : selectedObject.rotation;
      const nextDeg = (((isDelta ? curDeg + targetAngleOrWallStep : targetAngleOrWallStep) % 360) + 360) % 360;
      const curExt = getObjectHalfExtents(selectedObject.type, curDeg);
      const nextExt = getObjectHalfExtents(selectedObject.type, nextDeg);
      const cx = Math.max(
        nextExt.hx,
        Math.min(GRID_SIZE - nextExt.hx, selectedObject.x + curExt.hx)
      );
      const cy = Math.max(
        nextExt.hz,
        Math.min(GRID_SIZE - nextExt.hz, selectedObject.y + curExt.hz)
      );
      const nextX = cx - nextExt.hx;
      const nextY = cy - nextExt.hz;

      // Check solid collisions
      if (!meta.isFlatFloor) {
        const eps = 1e-5;
        const blocked = objects.some((o) => {
          if (o.id === selectedObject.id) return false;
          const om = OBJECT_CATALOG[o.type];
          if (om.kind === 'wall' || om.isFlatFloor) return false;
          const oDeg = o.rotation === 1 ? 90 : o.rotation;
          const oExt = getObjectHalfExtents(o.type, oDeg);
          const ocx = o.x + oExt.hx;
          const ocy = o.y + oExt.hz;
          return (
            Math.abs(ocx - cx) < oExt.hx + nextExt.hx - eps &&
            Math.abs(ocy - cy) < oExt.hz + nextExt.hz - eps
          );
        });
        if (blocked) {
          showToast('no room to turn it there');
          return;
        }
      }

      soundEngine.rotate();
      setObjects((prev) =>
        prev.map((o) =>
          o.id === selectedObject.id ? { ...o, x: nextX, y: nextY, rotation: nextDeg } : o
        )
      );
      await updateRoomObject(roomCode, selectedObject.id, {
        x: nextX,
        y: nextY,
        rotation: nextDeg,
      });
    },
    [selectedObject, objects, roomCode, showToast]
  );

  const handleRemoveSelected = useCallback(async () => {
    if (!selectedObject) return;
    const idToRemove = selectedObject.id;
    soundEngine.remove();
    setSelectedObjectId(null);
    setObjects((prev) => prev.filter((o) => o.id !== idToRemove));
    await deleteRoomObject(roomCode, idToRemove);
  }, [selectedObject, roomCode]);

  // Keyboard shortcuts while decorating
  useEffect(() => {
    if (!decorateMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'q' || k === 'r') {
        void handleSetAngle(k === 'q' ? 15 : 90, true);
      } else if (k === 'e') {
        void handleSetAngle(-15, true);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        void handleRemoveSelected();
      } else if (e.key === 'Escape') {
        setSelectedObjectId(null);
        setPendingPlaceType(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [decorateMode, handleSetAngle, handleRemoveSelected]);

  async function handleJoin(payload: { nickname: string; timezone: string; avatar: AvatarId }) {
    const member = await joinRoomAsMember({
      roomCode,
      nickname: payload.nickname,
      timezone: payload.timezone,
      avatar: payload.avatar,
    });
    setMembers((prev) => (prev.some((m) => m.id === member.id) ? prev : [...prev, member]));
    setCurrentMemberId(member.id);
    if (room) {
      saveRecentRoom({
        code: room.code,
        name: room.name,
        nickname: member.nickname,
        lastVisited: new Date().toISOString(),
      });
    }
    soundEngine.place();
  }

  async function handleCreateHereLocal() {
    const data = await createLocalRoomWithCode(roomCode);
    setRoom(data.room);
    setDraftName(data.room.name);
    setMembers(data.members);
    setObjects(data.objects);
    setLetters(data.letters);
    setCapsules(data.capsules);
    setBucketItems(data.bucketItems);
    setPhotos(data.photos);
    setStrokes(data.strokes);
    setPuzzle(data.puzzle);
    setNotFound(false);
  }

  async function handleSaveRoomName(e: React.FormEvent) {
    e.preventDefault();
    setEditingName(false);
    if (!room || draftName.trim() === room.name) return;
    const updated = await renameRoom(roomCode, draftName);
    if (updated) {
      setRoom(updated);
      saveRecentRoom({
        code: updated.code,
        name: updated.name,
        nickname: currentMember?.nickname,
        lastVisited: new Date().toISOString(),
      });
      showToast('renamed room');
    }
  }

  async function handleMoveObject(id: string, x: number, y: number, rotation: number) {
    soundEngine.place();
    setObjects((prev) => prev.map((o) => (o.id === id ? { ...o, x, y, rotation } : o)));
    await updateRoomObject(roomCode, id, { x, y, rotation });
  }

  async function handlePlacePending(type: ObjectType, x: number, y: number, rotation: number) {
    const meta = OBJECT_CATALOG[type];
    const zIndex = meta.isFlatFloor ? 0 : meta.kind === 'wall' ? 1 : 2;
    soundEngine.place();
    const created = await addRoomObject({
      room_code: roomCode,
      type,
      x,
      y,
      rotation,
      z_index: zIndex,
      placed_by: currentMember?.nickname ?? 'someone',
    });
    setObjects((prev) => (prev.some((o) => o.id === created.id) ? prev : [...prev, created]));
    setSelectedObjectId(created.id);
    setPendingPlaceType(null);
  }

  function handleInspectObject(obj: RoomObject) {
    if (obj.type === 'wall_clock') {
      soundEngine.click();
      setShowClocks(true);
      return;
    }
    if (obj.type === 'desk') {
      soundEngine.click();
      setShowLetters(true);
      return;
    }
    if (obj.type === 'wall_shelf') {
      soundEngine.click();
      setShowCapsules(true);
      return;
    }
    if (obj.type === 'corkboard') {
      soundEngine.click();
      setShowBucketList(true);
      return;
    }
    if (obj.type === 'tv') {
      soundEngine.click();
      setShowPhotobooth(true);
      return;
    }
    if (obj.type === 'laptop') {
      soundEngine.click();
      setShowHangout(true);
      return;
    }
    if (obj.type === 'easel') {
      soundEngine.click();
      setShowDrawing(true);
      return;
    }
    if (obj.type === 'puzzle_table') {
      soundEngine.click();
      setShowJigsaw(true);
      return;
    }
    if (obj.type === 'cat') {
      const CAT_MOODS = [
        'purr~ the black cat blinked slowly at you',
        'purr~ curled up warm in the sunbeam',
        'purr~ swaying its tail to the cozy lo-fi',
        'purr~ watching tiny dust motes float by',
      ];
      soundEngine.meow();
      setCatPurrUntil(Date.now() + 2200);
      setCatMoodIdx((idx) => (idx + 1) % CAT_MOODS.length);
      showToast(CAT_MOODS[catMoodIdx % CAT_MOODS.length]);
      return;
    }
    if (obj.type === 'window') {
      cycleLighting();
      return;
    }
    if (obj.type === 'floorlamp' || obj.type === 'night') {
      toggleRoomLights();
      return;
    }
    if (obj.type === 'radio') {
      soundEngine.click();
      setShowAudio((s) => !s);
      return;
    }
    soundEngine.click();
    setInspectedObject(obj);
  }

  function cycleLighting() {
    const next = LIGHTING_CYCLE[(LIGHTING_CYCLE.indexOf(lightingMode) + 1) % LIGHTING_CYCLE.length];
    setLightingMode(next);
    soundEngine.click();
    showToast(`lighting: ${next}`);
  }

  function toggleRoomLights() {
    setLightsOn((prev) => {
      const next = !prev;
      soundEngine.click();
      showToast(next ? 'room lights on — bright & warm' : 'room lamps dimmed');
      return next;
    });
  }

  function handleToggleMusic() {
    const playing = soundEngine.toggleMusic();
    setMusicPlaying(playing);
    setSfxEnabled(soundEngine.sfxEnabled);
    showToast(playing ? 'cozy lo-fi playing' : 'music paused');
  }

  function handleToggleRain() {
    const next = !rainEnabled;
    soundEngine.setRainEnabled(next);
    setRainEnabled(next);
  }

  function handleToggleSfx() {
    const next = !sfxEnabled;
    soundEngine.sfxEnabled = next;
    setSfxEnabled(next);
    if (next) soundEngine.click();
  }

  function handleVolumeChange(val: number) {
    soundEngine.setVolume(val);
    setVolume(val);
  }

  async function handleCopyInvite() {
    const url = `${window.location.origin}/room/${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      soundEngine.click();
      showToast('copied invite link!');
    } catch {
      showToast(`share: /room/${roomCode}`);
    }
  }

  async function handleUpdateMyTimezone(timezone: string) {
    if (!currentMember) return;
    const updated = await updateMemberProfile(roomCode, currentMember.id, { timezone });
    if (updated) {
      setMembers((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      showToast('updated your timezone');
    }
  }

  // Phase 2 Handlers
  const refreshLetters = useCallback(async () => {
    const list = await fetchLetters(roomCode);
    setLetters(list);
  }, [roomCode]);

  const refreshCapsules = useCallback(async () => {
    const list = await fetchCapsules(roomCode);
    setCapsules(list);
  }, [roomCode]);

  async function handleCreateLetter(payload: {
    to_member: string;
    content: string;
    unlock_at: string;
  }) {
    await createLetter({
      room_code: roomCode,
      from_member: currentMember?.nickname ?? 'someone',
      to_member: payload.to_member,
      content: payload.content,
      unlock_at: payload.unlock_at,
    });
    await refreshLetters();
    showToast('letter sealed on the desk');
  }

  async function handleCreateCapsule(payload: { content: string; unlock_at: string }) {
    await createCapsule({
      room_code: roomCode,
      author: currentMember?.nickname ?? 'someone',
      content: payload.content,
      unlock_at: payload.unlock_at,
    });
    await refreshCapsules();
    showToast('time capsule placed on the shelf');
  }

  async function handleAddBucketItem(payload: { text: string; assigned_to: string | null }) {
    const created = await addBucketItem({
      room_code: roomCode,
      text: payload.text,
      added_by: currentMember?.nickname ?? 'someone',
      assigned_to: payload.assigned_to,
    });
    setBucketItems((prev) => (prev.some((i) => i.id === created.id) ? prev : [...prev, created]));
  }

  async function handleToggleBucketItem(id: string, done: boolean) {
    setBucketItems((prev) => prev.map((item) => (item.id === id ? { ...item, done } : item)));
    await toggleBucketItem(roomCode, id, done);
  }

  async function handleDeleteBucketItem(id: string) {
    setBucketItems((prev) => prev.filter((item) => item.id !== id));
    await deleteBucketItem(roomCode, id);
  }

  async function handleSavePhoto(dataUrl: string, layout: string, toastMessage = 'pinned strip to photo wall!') {
    const saved = await saveRoomPhoto({
      room_code: roomCode,
      storage_path: dataUrl,
      layout,
    });
    setPhotos((prev) => (prev.some((p) => p.id === saved.id) ? prev : [saved, ...prev]));
    showToast(toastMessage);
  }

  async function handleSavePainting(dataUrl: string, title?: string) {
    const cleanTitle = title?.trim();
    const layout = cleanTitle ? `painting: ${cleanTitle}` : 'painting';
    await handleSavePhoto(dataUrl, layout, 'saved painting to easel gallery!');
  }

  async function handleDeletePhoto(id: string) {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    await deleteRoomPhoto(roomCode, id);
  }

  async function handleSaveHangoutUrl(url: string | null) {
    const updated = await updateRoomHangoutUrl(roomCode, url);
    if (updated) {
      setRoom(updated);
      showToast(url ? 'pinned call link to laptop' : 'reset to instant room call');
    }
  }

  async function handleAddStroke(strokeData: CanvasStrokeData) {
    const created = await addCanvasStroke(roomCode, strokeData);
    setStrokes((prev) => (prev.some((s) => s.id === created.id) ? prev : [...prev, created]));
  }

  async function handleUndoStroke(strokeId: string) {
    setStrokes((prev) => prev.filter((s) => s.id !== strokeId));
    await undoLastCanvasStroke(roomCode, strokeId);
  }

  async function handleClearStrokes() {
    setStrokes([]);
    await clearCanvasStrokes(roomCode);
  }

  async function handleSavePuzzle(payload: {
    image_data: string;
    grid_size: 3 | 4 | 5;
    placements: (number | null)[];
  }) {
    const saved = await savePuzzleGame({
      room_code: roomCode,
      ...payload,
    });
    setPuzzle(saved);
  }

  async function handleChangeRoomStyle(nextStyle: RoomStyleConfig) {
    setRoom((prev) => (prev ? { ...prev, style: nextStyle } : prev));
    const updated = await updateRoomStyle(roomCode, nextStyle);
    if (updated) {
      setRoom(updated);
    }
  }

  if (loading) {
    return (
      <div className="center-state-page">
        <div className="cozy-card">opening the door...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="center-state-page">
        <div className="cozy-card">
          <h2>hmm, something went sideways</h2>
          <p>{loadError}</p>
          <Link to="/" className="btn-primary">
            back home
          </Link>
        </div>
      </div>
    );
  }

  if (notFound || !room) {
    return (
      <div className="center-state-page">
        <div className="cozy-card">
          <h2>room &ldquo;{roomCode}&rdquo; wasn&apos;t found</h2>
          <p>
            {isSupabaseConfigured
              ? 'double-check your invite link, or create a fresh snuggle room from home.'
              : 'in local browser mode, rooms live in the browser where they were created.'}
          </p>
          <div className="modal-actions">
            {!isSupabaseConfigured && (
              <button type="button" className="btn-secondary" onClick={() => void handleCreateHereLocal()}>
                create &ldquo;{roomCode}&rdquo; here
              </button>
            )}
            <Link to="/" className="btn-primary">
              go home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`room-page period-${effectivePeriod} ${lightsOn ? 'is-lights-on' : 'is-lights-off'}`}
      style={{ backgroundColor: room.style?.bgColor ?? undefined }}
    >
      {/* Top Floating Bar */}
      <header className="room-topbar">
        <div className="topbar-left">
          <Link to="/" className="home-chip" title="back to snuggle room home">
            ← snuggle room
          </Link>

          {editingName ? (
            <form onSubmit={(e) => void handleSaveRoomName(e)} className="rename-form">
              <input
                type="text"
                className="rename-input"
                maxLength={36}
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => void handleSaveRoomName({ preventDefault: () => {} } as React.FormEvent)}
                autoFocus
              />
            </form>
          ) : (
            <button
              type="button"
              className="room-title-chip"
              onClick={() => {
                setDraftName(room.name);
                setEditingName(true);
              }}
              title="click to rename room"
            >
              <strong>{room.name}</strong>
              <span className="edit-pencil">
                <PixelIcon name="pencil" size={13} />
              </span>
              <span className="room-code-text">#{room.code}</span>
            </button>
          )}
        </div>

        <div className="topbar-right">
          <ClockStrip
            members={members}
            currentMemberId={currentMemberId}
            onlineMemberIds={onlineMemberIds}
            now={now}
            onOpenClocks={() => setShowClocks(true)}
          />
          <button
            type="button"
            className="btn-wave"
            onClick={() => {
              const name = currentMember?.nickname ?? 'someone';
              signalRef.current?.sendWave(name);
              soundEngine.seal();
              showToast('sent a cozy wave to the room!');
            }}
            title="send a cozy wave to friends in the room"
          >
            <PixelIcon name="heart" size={13} /> wave
          </button>
          <button
            type="button"
            className="btn-circle-help"
            onClick={() => {
              soundEngine.click();
              setShowGuide(true);
            }}
            title="what does each object do?"
            aria-label="room guide"
          >
            ?
          </button>
          <button type="button" className="btn-invite" onClick={() => void handleCopyInvite()}>
            share link
          </button>
        </div>
      </header>

      {/* Main Centered 3D Room */}
      <main className="room-stage">
        <div
          className={`plate-3d period-${effectivePeriod} ${lightsOn ? 'is-lights-on' : 'is-lights-off'}`}
        >
          <Room3DCanvas
            objects={objects}
            decorateMode={decorateMode}
            lightingPeriod={effectivePeriod}
            lightsOn={lightsOn}
            style={room.style}
            selectedObjectId={selectedObjectId}
            pendingPlaceType={pendingPlaceType}
            catPurrUntil={catPurrUntil}
            onSelectObject={setSelectedObjectId}
            onMoveObject={(id, x, y, rot) => void handleMoveObject(id, x, y, rot)}
            onPlacePending={(type, x, y, rot) => void handlePlacePending(type, x, y, rot)}
            onInspectObject={handleInspectObject}
          />
        </div>

        {toast && (
          <div className="room-toast" role="status">
            {toast}
          </div>
        )}
      </main>

      {/* Bottom Decorate Controls + Main Toolbar */}
      <footer className="room-dock">
        {decorateMode && selectedObject && (
          <div className="selection-bar">
            <span className="selection-name">{OBJECT_CATALOG[selectedObject.type].label}</span>
            {OBJECT_CATALOG[selectedObject.type].kind === 'wall' ? (
              <button
                type="button"
                className="btn-tool-sm"
                onClick={() => void handleSetAngle(0, true)}
                title="move to next wall"
              >
                ⇄ next wall
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-tool-sm"
                  onClick={() => void handleSetAngle(15, true)}
                  title="rotate left 15° (Q)"
                >
                  ↺ 15°
                </button>
                <button
                  type="button"
                  className="btn-tool-sm"
                  onClick={() => void handleSetAngle(-15, true)}
                  title="rotate right 15° (E)"
                >
                  ↻ 15°
                </button>
                <label className="ang-slider-label">
                  <input
                    type="range"
                    min={0}
                    max={359}
                    value={Math.round(selectedObject.rotation === 1 ? 90 : selectedObject.rotation)}
                    onChange={(e) => void handleSetAngle(Number(e.target.value), false)}
                    className="ang-slider"
                    aria-label="piece angle"
                  />
                  <span>{Math.round(selectedObject.rotation === 1 ? 90 : selectedObject.rotation)}°</span>
                </label>
              </>
            )}
            <button
              type="button"
              className="btn-tool-sm is-danger"
              onClick={() => void handleRemoveSelected()}
              title="remove (Del)"
            >
              ✕ remove
            </button>
          </div>
        )}

        {decorateMode && (
          <FurnitureTray
            pendingPlaceType={pendingPlaceType}
            onSelectForPlacement={(type) => {
              setPendingPlaceType(type);
              setSelectedObjectId(null);
            }}
          />
        )}

        {showAudio && (
          <AudioPopover
            musicPlaying={musicPlaying}
            rainEnabled={rainEnabled}
            sfxEnabled={sfxEnabled}
            volume={volume}
            onToggleMusic={handleToggleMusic}
            onToggleRain={handleToggleRain}
            onToggleSfx={handleToggleSfx}
            onChangeVolume={handleVolumeChange}
            onClose={() => setShowAudio(false)}
          />
        )}

        <div className="room-toolbar">
          <button
            type="button"
            className={`toolbar-btn ${decorateMode ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.click();
              setDecorateMode((d) => !d);
              setSelectedObjectId(null);
              setPendingPlaceType(null);
            }}
          >
            <PixelIcon name={decorateMode ? 'check' : 'pencil'} size={15} />
            {decorateMode ? 'done' : 'decorate'}
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowStyleModal(true);
            }}
          >
            <PixelIcon name="palette" size={15} />
            style
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowPhotobooth(true);
            }}
          >
            <PixelIcon name="camera" size={15} />
            booth{photos.length > 0 ? ` (${photos.length})` : ''}
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowHangout(true);
            }}
          >
            <PixelIcon name="laptop" size={15} />
            call
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowDrawing(true);
            }}
          >
            <PixelIcon name="brush" size={15} />
            draw
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowJigsaw(true);
            }}
          >
            <PixelIcon name="puzzle" size={15} />
            puzzle
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowLetters(true);
            }}
          >
            <PixelIcon name="letter" size={15} />
            letters{unlockedLettersCount > 0 ? ` (${unlockedLettersCount})` : ''}
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowCapsules(true);
            }}
          >
            <PixelIcon name="capsule" size={15} />
            capsule{capsules.length > 0 ? ` (${capsules.length})` : ''}
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowBucketList(true);
            }}
          >
            <PixelIcon name="pin" size={15} />
            list{openBucketCount > 0 ? ` (${openBucketCount})` : ''}
          </button>

          <button
            type="button"
            className="toolbar-btn"
            onClick={() => {
              soundEngine.click();
              setShowClocks(true);
            }}
          >
            <PixelIcon name="clock" size={15} />
            clocks ({members.length})
          </button>

          <button type="button" className="toolbar-btn" onClick={cycleLighting}>
            <PixelIcon
              name={effectivePeriod === 'night' ? 'moon' : effectivePeriod === 'golden' ? 'sunset' : 'sun'}
              size={15}
            />
            {lightingMode}
          </button>

          <button
            type="button"
            className={`toolbar-btn ${lightsOn ? 'is-active' : ''}`}
            onClick={toggleRoomLights}
            title="switch bright room lights on or dim"
          >
            <PixelIcon name="lamp" size={15} />
            {lightsOn ? 'lights on' : 'lights dim'}
          </button>

          <button
            type="button"
            className={`toolbar-btn ${musicPlaying ? 'is-active' : ''}`}
            onClick={() => {
              if (!musicPlaying && !showAudio) {
                handleToggleMusic();
              } else {
                setShowAudio((s) => !s);
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              setShowAudio((s) => !s);
            }}
            title="click to play/pause cozy lo-fi, or open mixer"
          >
            <PixelIcon name="music" size={15} />
            {musicPlaying ? 'lo-fi on' : 'cozy music'}
          </button>

          <button
            type="button"
            className={`toolbar-btn ${showAudio ? 'is-active' : ''}`}
            onClick={() => setShowAudio((s) => !s)}
            title="open sound mixer"
            aria-label="sound mixer"
          >
            <PixelIcon name="mixer" size={15} />
            mixer
          </button>
        </div>
      </footer>

      {/* Join Flow Modal */}
      {!currentMember && (
        <JoinRoomModal roomName={room.name} roomCode={room.code} onJoin={handleJoin} />
      )}

      {/* Phase 1 & 2 Modals */}
      {showClocks && (
        <TimeZoneClocksModal
          members={members}
          currentMemberId={currentMemberId}
          now={now}
          onUpdateMyTimezone={handleUpdateMyTimezone}
          onClose={() => setShowClocks(false)}
        />
      )}

      {showLetters && (
        <LettersModal
          letters={letters}
          members={members}
          currentNickname={currentMember?.nickname ?? 'someone'}
          onCreateLetter={handleCreateLetter}
          onRefreshLetters={refreshLetters}
          onClose={() => setShowLetters(false)}
        />
      )}

      {showCapsules && (
        <CapsuleModal
          capsules={capsules}
          currentNickname={currentMember?.nickname ?? 'someone'}
          onCreateCapsule={handleCreateCapsule}
          onRefreshCapsules={refreshCapsules}
          onClose={() => setShowCapsules(false)}
        />
      )}

      {showBucketList && (
        <BucketListModal
          items={bucketItems}
          members={members}
          currentNickname={currentMember?.nickname ?? 'someone'}
          onAddItem={handleAddBucketItem}
          onToggleItem={handleToggleBucketItem}
          onDeleteItem={handleDeleteBucketItem}
          onClose={() => setShowBucketList(false)}
        />
      )}

      {showGuide && <RoomGuideModal onClose={() => setShowGuide(false)} />}

      {showPhotobooth && (
        <PhotoboothModal
          roomCode={room.code}
          roomName={room.name}
          members={members}
          onlineFriendNames={members
            .filter((m) => m.id !== currentMemberId && onlineMemberIds.includes(m.id))
            .map((m) => m.nickname)}
          currentNickname={currentMember?.nickname ?? 'someone'}
          photos={photos}
          boothSession={boothSession}
          syncedCountdownSignal={syncedCountdownSignal}
          friendLiveFrame={friendLiveFrame}
          syncedBanner={syncedBoothBanner}
          onSaveBoothSession={async (sessionPayload) => {
            const saved = await saveBoothSession(sessionPayload);
            setBoothSession(saved);
          }}
          onClearBoothSession={async () => {
            await clearBoothSession(roomCode);
            setBoothSession(null);
            setSyncedBoothBanner(null);
          }}
          onTriggerSyncedCountdown={(targetSlot, autoSeries) => {
            signalRef.current?.sendBoothCountdown({
              fromNickname: currentMember?.nickname ?? 'someone',
              targetSlot,
              startAtMs: Date.now(),
              autoSeries,
            });
          }}
          onBroadcastBoothSlot={(payload) => {
            signalRef.current?.sendBoothSlot({
              ...payload,
              fromNickname: currentMember?.nickname ?? 'someone',
            });
          }}
          onSendLiveFrame={(dataUrl) => {
            signalRef.current?.sendBoothLiveFrame({
              fromNickname: currentMember?.nickname ?? 'someone',
              dataUrl,
            });
          }}
          onSavePhoto={handleSavePhoto}
          onDeletePhoto={handleDeletePhoto}
          onClose={() => setShowPhotobooth(false)}
        />
      )}

      {showHangout && (
        <HangoutModal
          roomCode={room.code}
          roomName={room.name}
          hangoutUrl={room.hangout_url}
          onSaveHangoutUrl={handleSaveHangoutUrl}
          onClose={() => setShowHangout(false)}
        />
      )}

      {showDrawing && (
        <DrawingCanvasModal
          strokes={strokes}
          currentNickname={currentMember?.nickname ?? 'someone'}
          savedPaintings={photos.filter((p) => p.layout.startsWith('painting'))}
          onAddStroke={handleAddStroke}
          onUndoStroke={handleUndoStroke}
          onClearStrokes={handleClearStrokes}
          onSavePainting={handleSavePainting}
          onDeletePainting={handleDeletePhoto}
          onPinToWall={async (dataUrl) => {
            await handleSavePhoto(dataUrl, 'easel art', 'pinned easel art to photo wall!');
            setShowDrawing(false);
            setShowPhotobooth(true);
          }}
          onClose={() => setShowDrawing(false)}
        />
      )}

      {showJigsaw && (
        <JigsawModal
          puzzle={puzzle}
          photos={photos}
          onSavePuzzle={handleSavePuzzle}
          onClose={() => setShowJigsaw(false)}
        />
      )}

      {showStyleModal && (
        <RoomStyleModal
          style={room.style}
          onChangeStyle={handleChangeRoomStyle}
          onClose={() => setShowStyleModal(false)}
        />
      )}

      {inspectedObject && (
        <ObjectFeatureModal
          object={inspectedObject}
          onClose={() => setInspectedObject(null)}
          onEnterDecorateMode={() => {
            setDecorateMode(true);
            setSelectedObjectId(inspectedObject.id);
          }}
        />
      )}
    </div>
  );
};
