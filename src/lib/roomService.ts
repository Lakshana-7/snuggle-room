import { createStarterObjects, generateRoomCode } from '../data/catalog';
import type {
  AvatarId,
  BoothSession,
  BucketItem,
  CanvasStroke,
  CanvasStrokeData,
  Capsule,
  Letter,
  Member,
  PuzzleGame,
  RecentRoom,
  Room,
  RoomObject,
  RoomPhoto,
  RoomStyleConfig,
} from '../types/room';
import { getRoomSupabaseClient, isSupabaseConfigured } from './supabase';

const RECENT_ROOMS_KEY = 'snuggleroom:recent_rooms';
const LEGACY_RECENT_ROOMS_KEY = 'tinyroom:recent_rooms';
const LOCAL_ROOMS_PREFIX = 'snuggleroom:local_room:';
const LEGACY_LOCAL_ROOMS_PREFIX = 'tinyroom:local_room:';
const MEMBER_SESSION_PREFIX = 'snuggleroom:member_id:';
const LEGACY_MEMBER_SESSION_PREFIX = 'tinyroom:member_id:';

interface RawStoredLetter {
  id: string;
  room_code: string;
  from_member: string;
  to_member: string;
  content: string;
  unlock_at: string;
  created_at: string;
}

interface RawStoredCapsule {
  id: string;
  room_code: string;
  author: string;
  content: string;
  unlock_at: string;
  created_at: string;
}

interface LocalRoomBundle {
  room: Room;
  members: Member[];
  objects: RoomObject[];
  letters?: RawStoredLetter[];
  capsules?: RawStoredCapsule[];
  bucketItems?: BucketItem[];
  photos?: RoomPhoto[];
  strokes?: CanvasStroke[];
  puzzle?: PuzzleGame | null;
  boothSession?: BoothSession | null;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function maskLetterForClient(row: RawStoredLetter, nowMs = Date.now()): Letter {
  const unlocked = new Date(row.unlock_at).getTime() <= nowMs;
  return {
    id: row.id,
    room_code: row.room_code,
    from_member: row.from_member,
    to_member: row.to_member,
    content: unlocked ? row.content : null,
    unlock_at: row.unlock_at,
    created_at: row.created_at,
    is_unlocked: unlocked,
  };
}

function maskCapsuleForClient(row: RawStoredCapsule, nowMs = Date.now()): Capsule {
  const unlocked = new Date(row.unlock_at).getTime() <= nowMs;
  return {
    id: row.id,
    room_code: row.room_code,
    author: row.author,
    content: unlocked ? row.content : null,
    unlock_at: row.unlock_at,
    created_at: row.created_at,
    is_unlocked: unlocked,
  };
}

// --- Recent rooms (browser localStorage, with legacy tinyroom migration) ---

export function getRecentRooms(): RecentRoom[] {
  try {
    const raw =
      localStorage.getItem(RECENT_ROOMS_KEY) ?? localStorage.getItem(LEGACY_RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentRoom[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentRoom(entry: RecentRoom): void {
  try {
    const current = getRecentRooms().filter((r) => r.code !== entry.code);
    const next = [entry, ...current].slice(0, 12);
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function removeRecentRoom(code: string): RecentRoom[] {
  try {
    const next = getRecentRooms().filter((r) => r.code !== code);
    localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(next));
    localStorage.removeItem(LEGACY_RECENT_ROOMS_KEY);
    return next;
  } catch {
    return [];
  }
}

export function getStoredMemberId(roomCode: string): string | null {
  try {
    return (
      localStorage.getItem(`${MEMBER_SESSION_PREFIX}${roomCode}`) ??
      localStorage.getItem(`${LEGACY_MEMBER_SESSION_PREFIX}${roomCode}`)
    );
  } catch {
    return null;
  }
}

export function setStoredMemberId(roomCode: string, memberId: string): void {
  try {
    localStorage.setItem(`${MEMBER_SESSION_PREFIX}${roomCode}`, memberId);
  } catch {
    // ignore
  }
}

// --- Local fallback store + cross-tab BroadcastChannel sync ---

function readLocalBundle(code: string): LocalRoomBundle | null {
  try {
    const raw =
      localStorage.getItem(`${LOCAL_ROOMS_PREFIX}${code}`) ??
      localStorage.getItem(`${LEGACY_LOCAL_ROOMS_PREFIX}${code}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalRoomBundle;
    return {
      ...parsed,
      letters: parsed.letters ?? [],
      capsules: parsed.capsules ?? [],
      bucketItems: parsed.bucketItems ?? [],
      photos: parsed.photos ?? [],
      strokes: parsed.strokes ?? [],
      puzzle: parsed.puzzle ?? null,
      boothSession: parsed.boothSession ?? null,
    };
  } catch {
    return null;
  }
}

function writeLocalBundle(code: string, bundle: LocalRoomBundle, broadcast = true): void {
  try {
    localStorage.setItem(`${LOCAL_ROOMS_PREFIX}${code}`, JSON.stringify(bundle));
    if (broadcast && typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(`room:${code}`);
      ch.postMessage({ type: 'sync', bundle });
      ch.close();
    }
  } catch {
    // ignore
  }
}

// --- Public Room API (Supabase when configured, local fallback otherwise) ---

export async function createRoom(roomName?: string): Promise<Room> {
  const code = generateRoomCode(10);
  const cleanName = roomName?.trim() || 'our snuggle room';
  const starterObjects = createStarterObjects(code);

  const client = getRoomSupabaseClient(code);
  if (client) {
    const { data: roomData, error: roomErr } = await client
      .from('rooms')
      .insert({ code, name: cleanName })
      .select()
      .single();

    if (roomErr || !roomData) {
      throw new Error(roomErr?.message || 'Could not create room');
    }

    const { error: objErr } = await client.from('room_objects').insert(starterObjects);
    if (objErr) {
      throw new Error(objErr.message);
    }

    saveRecentRoom({
      code: roomData.code,
      name: roomData.name,
      lastVisited: new Date().toISOString(),
    });

    return roomData as Room;
  }

  // Local mode
  const room: Room = {
    id: makeUuid(),
    code,
    name: cleanName,
    created_at: new Date().toISOString(),
  };

  const objects: RoomObject[] = starterObjects.map((o) => ({
    ...o,
    id: makeUuid(),
  }));

  writeLocalBundle(code, {
    room,
    members: [],
    objects,
    letters: [],
    capsules: [],
    bucketItems: [],
    photos: [],
    strokes: [],
    puzzle: null,
  });

  saveRecentRoom({
    code: room.code,
    name: room.name,
    lastVisited: new Date().toISOString(),
  });

  return room;
}

export interface LoadedRoomData {
  room: Room;
  members: Member[];
  objects: RoomObject[];
  letters: Letter[];
  capsules: Capsule[];
  bucketItems: BucketItem[];
  photos: RoomPhoto[];
  strokes: CanvasStroke[];
  puzzle: PuzzleGame | null;
  boothSession: BoothSession | null;
  mode: 'supabase' | 'local';
}

export async function loadRoom(code: string): Promise<LoadedRoomData | null> {
  const normalized = code.trim().toLowerCase();
  const client = getRoomSupabaseClient(normalized);

  if (client) {
    const { data: room, error: roomErr } = await client
      .from('rooms')
      .select('*')
      .eq('code', normalized)
      .maybeSingle();

    if (roomErr) throw new Error(roomErr.message);
    if (!room) return null;

    const [
      { data: members, error: memErr },
      { data: objects, error: objErr },
      { data: letters },
      { data: capsules },
      { data: bucketItems },
      { data: photos },
      { data: strokes },
      { data: puzzle },
      { data: boothSession },
    ] = await Promise.all([
      client.from('members').select('*').eq('room_code', normalized).order('joined_at', { ascending: true }),
      client.from('room_objects').select('*').eq('room_code', normalized).order('z_index', { ascending: true }),
      client.rpc('get_room_letters_summary', { p_room_code: normalized }),
      client.rpc('get_room_capsules_summary', { p_room_code: normalized }),
      client.from('bucket_items').select('*').eq('room_code', normalized).order('created_at', { ascending: true }),
      client.from('photos').select('*').eq('room_code', normalized).order('created_at', { ascending: false }),
      client.from('canvas_strokes').select('*').eq('room_code', normalized).order('created_at', { ascending: true }),
      client.from('puzzle_games').select('*').eq('room_code', normalized).maybeSingle(),
      client.from('booth_sessions').select('*').eq('room_code', normalized).maybeSingle(),
    ]);

    if (memErr) throw new Error(memErr.message);
    if (objErr) throw new Error(objErr.message);

    return {
      room: room as Room,
      members: (members || []) as Member[],
      objects: (objects || []) as RoomObject[],
      letters: (letters || []) as Letter[],
      capsules: (capsules || []) as Capsule[],
      bucketItems: (bucketItems || []) as BucketItem[],
      photos: (photos || []) as RoomPhoto[],
      strokes: (strokes || []) as CanvasStroke[],
      puzzle: (puzzle as PuzzleGame | null) ?? null,
      boothSession: (boothSession as BoothSession | null) ?? null,
      mode: 'supabase',
    };
  }

  // Local mode
  const bundle = readLocalBundle(normalized);
  if (!bundle) return null;
  const nowMs = Date.now();
  return {
    room: bundle.room,
    members: bundle.members,
    objects: bundle.objects,
    letters: (bundle.letters ?? []).map((l) => maskLetterForClient(l, nowMs)),
    capsules: (bundle.capsules ?? []).map((c) => maskCapsuleForClient(c, nowMs)),
    bucketItems: bundle.bucketItems ?? [],
    photos: bundle.photos ?? [],
    strokes: bundle.strokes ?? [],
    puzzle: bundle.puzzle ?? null,
    boothSession: bundle.boothSession ?? null,
    mode: 'local',
  };
}

export async function createLocalRoomWithCode(
  code: string,
  roomName = 'our snuggle room'
): Promise<LoadedRoomData> {
  const normalized = code.trim().toLowerCase();
  const room: Room = {
    id: makeUuid(),
    code: normalized,
    name: roomName,
    created_at: new Date().toISOString(),
  };
  const objects: RoomObject[] = createStarterObjects(normalized).map((o) => ({
    ...o,
    id: makeUuid(),
  }));
  const bundle: LocalRoomBundle = {
    room,
    members: [],
    objects,
    letters: [],
    capsules: [],
    bucketItems: [],
    photos: [],
    strokes: [],
    puzzle: null,
  };
  writeLocalBundle(normalized, bundle);
  return {
    room,
    members: [],
    objects,
    letters: [],
    capsules: [],
    bucketItems: [],
    photos: [],
    strokes: [],
    puzzle: null,
    boothSession: null,
    mode: 'local',
  };
}

export async function renameRoom(roomCode: string, nextName: string): Promise<Room | null> {
  const code = roomCode.trim().toLowerCase();
  const cleanName = nextName.trim() || 'our snuggle room';
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('rooms')
      .update({ name: cleanName })
      .eq('code', code)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Room;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return null;
  bundle.room = { ...bundle.room, name: cleanName };
  writeLocalBundle(code, bundle);
  return bundle.room;
}

export async function updateRoomHangoutUrl(
  roomCode: string,
  hangoutUrl: string | null
): Promise<Room | null> {
  const code = roomCode.trim().toLowerCase();
  const cleanUrl = hangoutUrl?.trim() || null;
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('rooms')
      .update({ hangout_url: cleanUrl })
      .eq('code', code)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Room;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return null;
  bundle.room = { ...bundle.room, hangout_url: cleanUrl };
  writeLocalBundle(code, bundle);
  return bundle.room;
}

export async function updateRoomStyle(
  roomCode: string,
  style: RoomStyleConfig
): Promise<Room | null> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('rooms')
      .update({ style })
      .eq('code', code)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Room;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return null;
  bundle.room = { ...bundle.room, style };
  writeLocalBundle(code, bundle);
  return bundle.room;
}

export async function joinRoomAsMember(params: {
  roomCode: string;
  nickname: string;
  timezone: string;
  avatar: AvatarId;
}): Promise<Member> {
  const code = params.roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('members')
      .insert({
        room_code: code,
        nickname: params.nickname.trim(),
        timezone: params.timezone,
        avatar: params.avatar,
      })
      .select()
      .single();

    if (error || !data) throw new Error(error?.message || 'Could not join room');
    const member = data as Member;
    setStoredMemberId(code, member.id);
    return member;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');

  const member: Member = {
    id: makeUuid(),
    room_code: code,
    nickname: params.nickname.trim(),
    timezone: params.timezone,
    avatar: params.avatar,
    joined_at: new Date().toISOString(),
  };

  bundle.members.push(member);
  writeLocalBundle(code, bundle);
  setStoredMemberId(code, member.id);
  return member;
}

export async function updateMemberProfile(
  roomCode: string,
  memberId: string,
  patch: Partial<Pick<Member, 'nickname' | 'timezone' | 'avatar'>>
): Promise<Member | null> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('members')
      .update(patch)
      .eq('id', memberId)
      .eq('room_code', code)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data as Member;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return null;
  const idx = bundle.members.findIndex((m) => m.id === memberId);
  if (idx === -1) return null;
  bundle.members[idx] = { ...bundle.members[idx], ...patch };
  writeLocalBundle(code, bundle);
  return bundle.members[idx];
}

// --- Phase 1: Room Objects ---

export async function addRoomObject(obj: Omit<RoomObject, 'id'>): Promise<RoomObject> {
  const code = obj.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('room_objects')
      .insert({ ...obj, room_code: code })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not place object');
    return data as RoomObject;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const created: RoomObject = { ...obj, room_code: code, id: makeUuid() };
  bundle.objects.push(created);
  writeLocalBundle(code, bundle);
  return created;
}

export async function updateRoomObject(
  roomCode: string,
  objectId: string,
  patch: Partial<Pick<RoomObject, 'x' | 'y' | 'rotation' | 'z_index'>>
): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('room_objects')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', objectId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  const idx = bundle.objects.findIndex((o) => o.id === objectId);
  if (idx === -1) return;
  bundle.objects[idx] = { ...bundle.objects[idx], ...patch };
  writeLocalBundle(code, bundle);
}

export async function deleteRoomObject(roomCode: string, objectId: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('room_objects')
      .delete()
      .eq('id', objectId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.objects = bundle.objects.filter((o) => o.id !== objectId);
  writeLocalBundle(code, bundle);
}

// --- Phase 2: Letters (server-enforced unlock_at) ---

export async function fetchLetters(roomCode: string): Promise<Letter[]> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client.rpc('get_room_letters_summary', { p_room_code: code });
    if (error) throw new Error(error.message);
    return (data || []) as Letter[];
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return [];
  const nowMs = Date.now();
  return (bundle.letters ?? [])
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((l) => maskLetterForClient(l, nowMs));
}

export async function createLetter(params: {
  room_code: string;
  from_member: string;
  to_member: string;
  content: string;
  unlock_at: string;
}): Promise<Letter> {
  const code = params.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client.from('letters').insert({
      room_code: code,
      from_member: params.from_member,
      to_member: params.to_member,
      content: params.content.trim(),
      unlock_at: params.unlock_at,
    });
    if (error) throw new Error(error.message);
    const list = await fetchLetters(code);
    return list[0];
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const raw: RawStoredLetter = {
    id: makeUuid(),
    room_code: code,
    from_member: params.from_member,
    to_member: params.to_member,
    content: params.content.trim(),
    unlock_at: params.unlock_at,
    created_at: new Date().toISOString(),
  };
  bundle.letters = [raw, ...(bundle.letters ?? [])];
  writeLocalBundle(code, bundle);
  return maskLetterForClient(raw);
}

// --- Phase 2: Time Capsule & Manifestations ---

export async function fetchCapsules(roomCode: string): Promise<Capsule[]> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client.rpc('get_room_capsules_summary', { p_room_code: code });
    if (error) throw new Error(error.message);
    return (data || []) as Capsule[];
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return [];
  const nowMs = Date.now();
  return (bundle.capsules ?? [])
    .slice()
    .sort((a, b) => new Date(a.unlock_at).getTime() - new Date(b.unlock_at).getTime())
    .map((c) => maskCapsuleForClient(c, nowMs));
}

export async function createCapsule(params: {
  room_code: string;
  author: string;
  content: string;
  unlock_at: string;
}): Promise<Capsule> {
  const code = params.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client.from('capsules').insert({
      room_code: code,
      author: params.author,
      content: params.content.trim(),
      unlock_at: params.unlock_at,
    });
    if (error) throw new Error(error.message);
    const list = await fetchCapsules(code);
    return list[list.length - 1];
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const raw: RawStoredCapsule = {
    id: makeUuid(),
    room_code: code,
    author: params.author,
    content: params.content.trim(),
    unlock_at: params.unlock_at,
    created_at: new Date().toISOString(),
  };
  bundle.capsules = [...(bundle.capsules ?? []), raw];
  writeLocalBundle(code, bundle);
  return maskCapsuleForClient(raw);
}

// --- Phase 2: Shared Bucket List ---

export async function fetchBucketItems(roomCode: string): Promise<BucketItem[]> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('bucket_items')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []) as BucketItem[];
  }

  const bundle = readLocalBundle(code);
  return bundle?.bucketItems ?? [];
}

export async function addBucketItem(params: {
  room_code: string;
  text: string;
  added_by: string;
  assigned_to: string | null;
}): Promise<BucketItem> {
  const code = params.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('bucket_items')
      .insert({
        room_code: code,
        text: params.text.trim(),
        done: false,
        added_by: params.added_by,
        assigned_to: params.assigned_to || null,
      })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not add item');
    return data as BucketItem;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const item: BucketItem = {
    id: makeUuid(),
    room_code: code,
    text: params.text.trim(),
    done: false,
    added_by: params.added_by,
    assigned_to: params.assigned_to || null,
    created_at: new Date().toISOString(),
  };
  bundle.bucketItems = [...(bundle.bucketItems ?? []), item];
  writeLocalBundle(code, bundle);
  return item;
}

export async function toggleBucketItem(roomCode: string, itemId: string, done: boolean): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('bucket_items')
      .update({ done })
      .eq('id', itemId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.bucketItems = (bundle.bucketItems ?? []).map((item) =>
    item.id === itemId ? { ...item, done } : item
  );
  writeLocalBundle(code, bundle);
}

export async function deleteBucketItem(roomCode: string, itemId: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('bucket_items')
      .delete()
      .eq('id', itemId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.bucketItems = (bundle.bucketItems ?? []).filter((item) => item.id !== itemId);
  writeLocalBundle(code, bundle);
}

// --- Phase 3: Photobooth Photo Wall ---

export async function fetchRoomPhotos(roomCode: string): Promise<RoomPhoto[]> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('photos')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []) as RoomPhoto[];
  }

  const bundle = readLocalBundle(code);
  return bundle?.photos ?? [];
}

export async function saveRoomPhoto(params: {
  room_code: string;
  storage_path: string;
  layout: string;
}): Promise<RoomPhoto> {
  const code = params.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('photos')
      .insert({
        room_code: code,
        storage_path: params.storage_path,
        layout: params.layout,
      })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not save photo');
    return data as RoomPhoto;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const photo: RoomPhoto = {
    id: makeUuid(),
    room_code: code,
    storage_path: params.storage_path,
    layout: params.layout,
    created_at: new Date().toISOString(),
  };
  bundle.photos = [photo, ...(bundle.photos ?? [])].slice(0, 24);
  writeLocalBundle(code, bundle);
  return photo;
}

export async function deleteRoomPhoto(roomCode: string, photoId: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('photos')
      .delete()
      .eq('id', photoId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.photos = (bundle.photos ?? []).filter((p) => p.id !== photoId);
  writeLocalBundle(code, bundle);
}

// --- Phase 4: Shared Drawing Canvas & Shared Jigsaw ---

export async function fetchCanvasStrokes(roomCode: string): Promise<CanvasStroke[]> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('canvas_strokes')
      .select('*')
      .eq('room_code', code)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []) as CanvasStroke[];
  }

  const bundle = readLocalBundle(code);
  return bundle?.strokes ?? [];
}

export async function addCanvasStroke(
  roomCode: string,
  strokeData: CanvasStrokeData
): Promise<CanvasStroke> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('canvas_strokes')
      .insert({ room_code: code, data: strokeData })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not save stroke');
    return data as CanvasStroke;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const stroke: CanvasStroke = {
    id: makeUuid(),
    room_code: code,
    data: strokeData,
    created_at: new Date().toISOString(),
  };
  bundle.strokes = [...(bundle.strokes ?? []), stroke];
  writeLocalBundle(code, bundle);
  return stroke;
}

export async function undoLastCanvasStroke(roomCode: string, strokeId: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client
      .from('canvas_strokes')
      .delete()
      .eq('id', strokeId)
      .eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.strokes = (bundle.strokes ?? []).filter((s) => s.id !== strokeId);
  writeLocalBundle(code, bundle);
}

export async function clearCanvasStrokes(roomCode: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client.from('canvas_strokes').delete().eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.strokes = [];
  writeLocalBundle(code, bundle);
}

export async function fetchPuzzleGame(roomCode: string): Promise<PuzzleGame | null> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('puzzle_games')
      .select('*')
      .eq('room_code', code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PuzzleGame | null) ?? null;
  }

  const bundle = readLocalBundle(code);
  return bundle?.puzzle ?? null;
}

export async function savePuzzleGame(params: {
  room_code: string;
  image_data: string;
  grid_size: 3 | 4 | 5;
  placements: (number | null)[];
}): Promise<PuzzleGame> {
  const code = params.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('puzzle_games')
      .upsert(
        {
          room_code: code,
          image_data: params.image_data,
          grid_size: params.grid_size,
          placements: params.placements,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'room_code' }
      )
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not save puzzle');
    return data as PuzzleGame;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const puzzle: PuzzleGame = {
    id: bundle.puzzle?.id ?? makeUuid(),
    room_code: code,
    image_data: params.image_data,
    grid_size: params.grid_size,
    placements: params.placements,
    updated_at: new Date().toISOString(),
  };
  bundle.puzzle = puzzle;
  writeLocalBundle(code, bundle);
  return puzzle;
}

export async function fetchBoothSession(roomCode: string): Promise<BoothSession | null> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('booth_sessions')
      .select('*')
      .eq('room_code', code)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as BoothSession | null) ?? null;
  }

  const bundle = readLocalBundle(code);
  return bundle?.boothSession ?? null;
}

export async function saveBoothSession(
  payload: Omit<BoothSession, 'id' | 'updated_at'>
): Promise<BoothSession> {
  const code = payload.room_code.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { data, error } = await client
      .from('booth_sessions')
      .upsert(
        {
          ...payload,
          room_code: code,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'room_code' }
      )
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Could not sync booth session');
    return data as BoothSession;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) throw new Error('Room not found');
  const next: BoothSession = {
    ...payload,
    id: bundle.boothSession?.id ?? makeUuid(),
    room_code: code,
    updated_at: new Date().toISOString(),
  };
  bundle.boothSession = next;
  writeLocalBundle(code, bundle);
  return next;
}

export async function clearBoothSession(roomCode: string): Promise<void> {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client) {
    const { error } = await client.from('booth_sessions').delete().eq('room_code', code);
    if (error) throw new Error(error.message);
    return;
  }

  const bundle = readLocalBundle(code);
  if (!bundle) return;
  bundle.boothSession = null;
  writeLocalBundle(code, bundle);
}

// --- Realtime Subscription ---

export interface RoomSubscriptionCallbacks {
  onRoomChange?: (room: Room) => void;
  onObjectsChange: (objects: RoomObject[]) => void;
  onMembersChange: (members: Member[]) => void;
  onLettersChange?: (letters: Letter[]) => void;
  onCapsulesChange?: (capsules: Capsule[]) => void;
  onBucketItemsChange?: (items: BucketItem[]) => void;
  onPhotosChange?: (photos: RoomPhoto[]) => void;
  onStrokesChange?: (strokes: CanvasStroke[]) => void;
  onPuzzleChange?: (puzzle: PuzzleGame | null) => void;
  onBoothSessionChange?: (session: BoothSession | null) => void;
}

export function subscribeToRoom(roomCode: string, callbacks: RoomSubscriptionCallbacks): () => void {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client && isSupabaseConfigured) {
    const channel = client
      .channel(`room:${code}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        async () => {
          const { data } = await client.from('rooms').select('*').eq('code', code).maybeSingle();
          if (data) callbacks.onRoomChange?.(data as Room);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_objects', filter: `room_code=eq.${code}` },
        async () => {
          const { data } = await client
            .from('room_objects')
            .select('*')
            .eq('room_code', code)
            .order('z_index', { ascending: true });
          if (data) callbacks.onObjectsChange(data as RoomObject[]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'members', filter: `room_code=eq.${code}` },
        async () => {
          const { data } = await client
            .from('members')
            .select('*')
            .eq('room_code', code)
            .order('joined_at', { ascending: true });
          if (data) callbacks.onMembersChange(data as Member[]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'letters', filter: `room_code=eq.${code}` },
        async () => {
          const list = await fetchLetters(code);
          callbacks.onLettersChange?.(list);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'capsules', filter: `room_code=eq.${code}` },
        async () => {
          const list = await fetchCapsules(code);
          callbacks.onCapsulesChange?.(list);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bucket_items', filter: `room_code=eq.${code}` },
        async () => {
          const list = await fetchBucketItems(code);
          callbacks.onBucketItemsChange?.(list);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'photos', filter: `room_code=eq.${code}` },
        async () => {
          const list = await fetchRoomPhotos(code);
          callbacks.onPhotosChange?.(list);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'canvas_strokes', filter: `room_code=eq.${code}` },
        async () => {
          const list = await fetchCanvasStrokes(code);
          callbacks.onStrokesChange?.(list);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'puzzle_games', filter: `room_code=eq.${code}` },
        async () => {
          const game = await fetchPuzzleGame(code);
          callbacks.onPuzzleChange?.(game);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'booth_sessions', filter: `room_code=eq.${code}` },
        async () => {
          const session = await fetchBoothSession(code);
          callbacks.onBoothSessionChange?.(session);
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }

  const notifyLocal = (bundle: LocalRoomBundle) => {
    const nowMs = Date.now();
    callbacks.onRoomChange?.(bundle.room);
    callbacks.onObjectsChange(bundle.objects);
    callbacks.onMembersChange(bundle.members);
    callbacks.onLettersChange?.((bundle.letters ?? []).map((l) => maskLetterForClient(l, nowMs)));
    callbacks.onCapsulesChange?.((bundle.capsules ?? []).map((c) => maskCapsuleForClient(c, nowMs)));
    callbacks.onBucketItemsChange?.(bundle.bucketItems ?? []);
    callbacks.onPhotosChange?.(bundle.photos ?? []);
    callbacks.onStrokesChange?.(bundle.strokes ?? []);
    callbacks.onPuzzleChange?.(bundle.puzzle ?? null);
    callbacks.onBoothSessionChange?.(bundle.boothSession ?? null);
  };

  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`room:${code}`) : null;
  if (channel) {
    channel.onmessage = (event) => {
      const payload = event.data as { type?: string; bundle?: LocalRoomBundle };
      if (payload?.type === 'sync' && payload.bundle) {
        notifyLocal(payload.bundle);
      }
    };
  }

  const onStorage = (e: StorageEvent) => {
    if (
      (e.key === `${LOCAL_ROOMS_PREFIX}${code}` || e.key === `${LEGACY_LOCAL_ROOMS_PREFIX}${code}`) &&
      e.newValue
    ) {
      try {
        const bundle = JSON.parse(e.newValue) as LocalRoomBundle;
        notifyLocal(bundle);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);

  return () => {
    channel?.close();
    window.removeEventListener('storage', onStorage);
  };
}

// --- Ephemeral Live Presence, Cozy Wave & Synced Photobooth Signals ---

export interface RoomSignalsCallbacks {
  onOnlineMembersChange: (memberIds: string[]) => void;
  onWave: (fromNickname: string) => void;
  onBoothCountdown: (payload: {
    fromNickname: string;
    targetSlot: number;
    startAtMs: number;
    autoSeries?: boolean;
  }) => void;
  onBoothSlot: (payload: {
    slotIndex: number;
    dataUrl: string;
    fromNickname: string;
    half?: 'primary' | 'secondary';
    mode?: 'single' | 'split';
  }) => void;
  onBoothLiveFrame?: (payload: { fromNickname: string; dataUrl: string }) => void;
}

export interface RoomSignalHandle {
  sendWave: (fromNickname: string) => void;
  sendBoothCountdown: (payload: {
    fromNickname: string;
    targetSlot: number;
    startAtMs: number;
    autoSeries?: boolean;
  }) => void;
  sendBoothSlot: (payload: {
    slotIndex: number;
    dataUrl: string;
    fromNickname: string;
    half?: 'primary' | 'secondary';
    mode?: 'single' | 'split';
  }) => void;
  sendBoothLiveFrame: (payload: { fromNickname: string; dataUrl: string }) => void;
  dispose: () => void;
}

export function connectRoomSignals(
  roomCode: string,
  memberId: string | null,
  callbacks: RoomSignalsCallbacks
): RoomSignalHandle {
  const code = roomCode.trim().toLowerCase();
  const client = getRoomSupabaseClient(code);

  if (client && isSupabaseConfigured) {
    const ch = client.channel(`room:${code}:live`, {
      config: { presence: { key: memberId ?? makeUuid() } },
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState();
      callbacks.onOnlineMembersChange(Object.keys(state));
    })
      .on('broadcast', { event: 'wave' }, ({ payload }) => {
        if (payload?.fromNickname) callbacks.onWave(String(payload.fromNickname));
      })
      .on('broadcast', { event: 'booth_countdown' }, ({ payload }) => {
        if (payload) {
          callbacks.onBoothCountdown(
            payload as {
              fromNickname: string;
              targetSlot: number;
              startAtMs: number;
              autoSeries?: boolean;
            }
          );
        }
      })
      .on('broadcast', { event: 'booth_slot' }, ({ payload }) => {
        if (payload) {
          callbacks.onBoothSlot(
            payload as {
              slotIndex: number;
              dataUrl: string;
              fromNickname: string;
              half?: 'primary' | 'secondary';
              mode?: 'single' | 'split';
            }
          );
        }
      })
      .on('broadcast', { event: 'booth_live_frame' }, ({ payload }) => {
        if (payload && callbacks.onBoothLiveFrame) {
          callbacks.onBoothLiveFrame(payload as { fromNickname: string; dataUrl: string });
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && memberId) {
          await ch.track({ online_at: new Date().toISOString() });
        }
      });

    return {
      sendWave: (fromNickname) => {
        void ch.send({ type: 'broadcast', event: 'wave', payload: { fromNickname } });
      },
      sendBoothCountdown: (payload) => {
        void ch.send({ type: 'broadcast', event: 'booth_countdown', payload });
      },
      sendBoothSlot: (payload) => {
        void ch.send({ type: 'broadcast', event: 'booth_slot', payload });
      },
      sendBoothLiveFrame: (payload) => {
        void ch.send({ type: 'broadcast', event: 'booth_live_frame', payload });
      },
      dispose: () => {
        void client.removeChannel(ch);
      },
    };
  }

  // Local BroadcastChannel presence + signals
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`room:${code}:live`) : null;
  const seen = new Map<string, number>();
  if (memberId) seen.set(memberId, Date.now());

  const emitOnline = () => {
    const cutoff = Date.now() - 8000;
    for (const [id, ts] of seen.entries()) {
      if (ts < cutoff && id !== memberId) seen.delete(id);
    }
    if (memberId) seen.set(memberId, Date.now());
    callbacks.onOnlineMembersChange(Array.from(seen.keys()));
  };

  emitOnline();

  const heartbeat = window.setInterval(() => {
    if (memberId && bc) {
      bc.postMessage({ type: 'heartbeat', memberId });
    }
    emitOnline();
  }, 3000);

  if (bc) {
    bc.onmessage = (e) => {
      const msg = e.data as { type?: string; memberId?: string; payload?: unknown };
      if (msg?.type === 'heartbeat' && msg.memberId) {
        seen.set(msg.memberId, Date.now());
        emitOnline();
      } else if (msg?.type === 'leave' && msg.memberId) {
        seen.delete(msg.memberId);
        emitOnline();
      } else if (msg?.type === 'wave' && msg.payload) {
        const p = msg.payload as { fromNickname?: string };
        if (p.fromNickname) callbacks.onWave(p.fromNickname);
      } else if (msg?.type === 'booth_countdown' && msg.payload) {
        callbacks.onBoothCountdown(
          msg.payload as {
            fromNickname: string;
            targetSlot: number;
            startAtMs: number;
            autoSeries?: boolean;
          }
        );
      } else if (msg?.type === 'booth_slot' && msg.payload) {
        callbacks.onBoothSlot(
          msg.payload as {
            slotIndex: number;
            dataUrl: string;
            fromNickname: string;
            half?: 'primary' | 'secondary';
            mode?: 'single' | 'split';
          }
        );
      } else if (msg?.type === 'booth_live_frame' && msg.payload && callbacks.onBoothLiveFrame) {
        callbacks.onBoothLiveFrame(msg.payload as { fromNickname: string; dataUrl: string });
      }
    };
    if (memberId) {
      bc.postMessage({ type: 'heartbeat', memberId });
    }
  }

  return {
    sendWave: (fromNickname) => {
      bc?.postMessage({ type: 'wave', payload: { fromNickname } });
    },
    sendBoothCountdown: (payload) => {
      bc?.postMessage({ type: 'booth_countdown', payload });
    },
    sendBoothSlot: (payload) => {
      bc?.postMessage({ type: 'booth_slot', payload });
    },
    sendBoothLiveFrame: (payload) => {
      bc?.postMessage({ type: 'booth_live_frame', payload });
    },
    dispose: () => {
      window.clearInterval(heartbeat);
      if (memberId) bc?.postMessage({ type: 'leave', memberId });
      bc?.close();
    },
  };
}
