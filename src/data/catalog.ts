import type { AvatarId, ObjectCatalogItem, ObjectType, RoomObject } from '../types/room';

export const GRID_SIZE = 8; // 8x8 floor grid (0..8)
export const WALL_HEIGHT_3D = 4; // 3D wall height in tile units

export const OBJECT_CATALOG: Record<ObjectType, ObjectCatalogItem> = {
  bed: {
    type: 'bed',
    label: 'pastel bed',
    kind: 'floor',
    width: 2,
    depth: 3,
    phase: 1,
    featureTitle: 'cozy bed',
    featureSubtitle: 'a soft pastel bed with fluffy pillows and folded throw.',
  },
  desk: {
    type: 'desk',
    label: 'wood desk',
    kind: 'floor',
    width: 2,
    depth: 1,
    phase: 2,
    featureTitle: 'letters & notes',
    featureSubtitle: 'write timed letters that unlock on a chosen date or open right away.',
  },
  bookshelf: {
    type: 'bookshelf',
    label: 'bookcase',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'bookcase',
    featureSubtitle: 'lined with pastel paperbacks and tiny keepsakes.',
  },
  rug: {
    type: 'rug',
    label: 'woven rug',
    kind: 'floor',
    width: 3,
    depth: 2,
    isFlatFloor: true,
    phase: 1,
    featureTitle: 'woven rug',
    featureSubtitle: 'a soft patterned rug anchoring the room.',
  },
  plant: {
    type: 'plant',
    label: 'potted plant',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'potted plant',
    featureSubtitle: 'a leafy corner buddy soaking up window sun.',
  },
  cat: {
    type: 'cat',
    label: 'black cat',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'little black cat',
    featureSubtitle: 'purrs softly when you pet it.',
  },
  tv: {
    type: 'tv',
    label: 'photo booth',
    kind: 'floor',
    width: 2,
    depth: 1,
    phase: 3,
    featureTitle: 'together photobooth',
    featureSubtitle: 'shoot 4-cut strips & split-frame poses together across any distance.',
  },
  laptop: {
    type: 'laptop',
    label: 'call laptop',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 3,
    featureTitle: 'laptop hangout corner',
    featureSubtitle: 'jump into a group video call or pin your shared meet link.',
  },
  easel: {
    type: 'easel',
    label: 'art easel',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 4,
    featureTitle: 'shared drawing canvas',
    featureSubtitle: 'doodle side-by-side in real time and save your artwork.',
  },
  puzzle_table: {
    type: 'puzzle_table',
    label: 'puzzle table',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 4,
    featureTitle: 'shared jigsaw game',
    featureSubtitle: 'turn any photo or photo-wall strip into a shared jigsaw puzzle.',
  },
  couch: {
    type: 'couch',
    label: 'plush sofa',
    kind: 'floor',
    width: 3,
    depth: 1,
    phase: 1,
    featureTitle: 'plush sofa',
    featureSubtitle: 'a 3-seater pastel sofa with cozy throw pillows.',
  },
  night: {
    type: 'night',
    label: 'nightstand',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'nightstand & lamp',
    featureSubtitle: 'warm bedside table with a glowing shade.',
  },
  dresser: {
    type: 'dresser',
    label: 'dresser',
    kind: 'floor',
    width: 2,
    depth: 1,
    phase: 1,
    featureTitle: 'pastel dresser',
    featureSubtitle: 'wooden drawers with a candle on top.',
  },
  bear: {
    type: 'bear',
    label: 'plushie bear',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'plushie bear',
    featureSubtitle: 'a huggable teddy bear keeping the room warm.',
  },
  floorlamp: {
    type: 'floorlamp',
    label: 'floor lamp',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'floor lamp',
    featureSubtitle: 'casts a gentle evening glow in the corner.',
  },
  bean: {
    type: 'bean',
    label: 'bean bag',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'pink bean bag',
    featureSubtitle: 'sink right in for late-night chats.',
  },
  window: {
    type: 'window',
    label: 'sun window',
    kind: 'wall',
    width: 2,
    depth: 1,
    phase: 1,
    featureTitle: 'sunlit window',
    featureSubtitle: 'click to shift room lighting between auto, day, golden hour, and night.',
  },
  wall_clock: {
    type: 'wall_clock',
    label: 'tz clocks',
    kind: 'wall',
    width: 2,
    depth: 1,
    phase: 1,
    featureTitle: 'time zone clocks',
    featureSubtitle: 'see what time it is for everyone in the room.',
  },
  wall_shelf: {
    type: 'wall_shelf',
    label: 'wall shelf',
    kind: 'wall',
    width: 2,
    depth: 1,
    phase: 2,
    featureTitle: 'time capsule shelf',
    featureSubtitle: 'seal memories & manifestations in jars until their unlock date.',
  },
  corkboard: {
    type: 'corkboard',
    label: 'corkboard',
    kind: 'wall',
    width: 2,
    depth: 1,
    phase: 2,
    featureTitle: 'shared bucket list',
    featureSubtitle: 'pin shared dreams, assign them, and tick them off together.',
  },
  frameA: {
    type: 'frameA',
    label: 'framed art',
    kind: 'wall',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'framed art',
    featureSubtitle: 'a tiny landscape painting hung on the wall.',
  },
  radio: {
    type: 'radio',
    label: 'cozy radio',
    kind: 'floor',
    width: 1,
    depth: 1,
    phase: 1,
    featureTitle: 'cozy radio',
    featureSubtitle: 'tap to open the music mixer and tune the room vibes.',
  },
};

export const CATALOG_LIST: ObjectCatalogItem[] = Object.values(OBJECT_CATALOG);

export const AVATARS: { id: AvatarId; label: string; color: string }[] = [
  { id: 'cat', label: 'black cat', color: '#4B2E23' },
  { id: 'sprout', label: 'sprout', color: '#7B8D58' },
  { id: 'peach', label: 'peach', color: '#E89176' },
  { id: 'star', label: 'star', color: '#E0AE54' },
  { id: 'mug', label: 'warm mug', color: '#B67E4E' },
  { id: 'cloud', label: 'cloud', color: '#8CA8BE' },
];

const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/**
 * Generates an unambiguous 10-character room code (spec requires 8+ chars).
 */
export function generateRoomCode(length = 10): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

/**
 * Extracts a clean room code from either a raw code or a full URL like https://.../room/abc12345
 */
export function parseRoomCodeInput(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/room\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return match[1].toLowerCase();
  }
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
}

/**
 * Cozy 3D pastel-pink starter layout.
 * Wall items: rotation 0 = North (z=0), 1 = West (x=0).
 * Floor items: x, y = top-left tile coords on the 8x8 grid, rotation = degrees.
 */
export function createStarterObjects(roomCode: string): Omit<RoomObject, 'id'>[] {
  return [
    // North wall (z = 0, x along 0..8)
    { room_code: roomCode, type: 'window', x: 1.5, y: 1.1, rotation: 0, z_index: 1, placed_by: 'starter' },
    { room_code: roomCode, type: 'wall_shelf', x: 4.5, y: 1.9, rotation: 0, z_index: 1, placed_by: 'starter' },
    { room_code: roomCode, type: 'frameA', x: 6.8, y: 1.6, rotation: 0, z_index: 1, placed_by: 'starter' },
    // West wall (x = 0, z along 0..8)
    { room_code: roomCode, type: 'wall_clock', x: 1.0, y: 1.8, rotation: 1, z_index: 1, placed_by: 'starter' },
    { room_code: roomCode, type: 'corkboard', x: 4.2, y: 1.5, rotation: 1, z_index: 1, placed_by: 'starter' },
    // Flat rug
    { room_code: roomCode, type: 'rug', x: 2.5, y: 3.5, rotation: 0, z_index: 0, placed_by: 'starter' },
    // Furniture & cozy buddies
    { room_code: roomCode, type: 'bed', x: 5.5, y: 0, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'night', x: 4.4, y: 0.1, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'desk', x: 1.5, y: 0.2, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'bookshelf', x: 0.2, y: 0.2, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'tv', x: 0.2, y: 2.0, rotation: 90, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'laptop', x: 0.5, y: 5.5, rotation: 90, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'easel', x: 6.7, y: 4.2, rotation: 235, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'puzzle_table', x: 3.5, y: 4.0, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'plant', x: 6.8, y: 6.6, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: roomCode, type: 'cat', x: 4.6, y: 3.8, rotation: 25, z_index: 3, placed_by: 'starter' },
    { room_code: roomCode, type: 'bear', x: 1.6, y: 6.4, rotation: 150, z_index: 2, placed_by: 'starter' },
  ];
}

/**
 * Crisp 2D isometric illustration layout for the landing page preview card.
 */
export function create2DPreviewObjects(): RoomObject[] {
  const list: Omit<RoomObject, 'id'>[] = [
    { room_code: 'preview', type: 'window', x: 2, y: 0, rotation: 0, z_index: 1, placed_by: 'starter' },
    { room_code: 'preview', type: 'wall_shelf', x: 5, y: 0, rotation: 0, z_index: 1, placed_by: 'starter' },
    { room_code: 'preview', type: 'wall_clock', x: 1, y: 0, rotation: 1, z_index: 1, placed_by: 'starter' },
    { room_code: 'preview', type: 'corkboard', x: 4, y: 0, rotation: 1, z_index: 1, placed_by: 'starter' },
    { room_code: 'preview', type: 'rug', x: 3, y: 3, rotation: 0, z_index: 0, placed_by: 'starter' },
    { room_code: 'preview', type: 'bed', x: 0, y: 0, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'bookshelf', x: 3, y: 0, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'desk', x: 0, y: 4, rotation: 1, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'easel', x: 6, y: 1, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'puzzle_table', x: 6, y: 3, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'tv', x: 6, y: 5, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'laptop', x: 2, y: 6, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'plant', x: 5, y: 0, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'plant', x: 0, y: 6, rotation: 0, z_index: 2, placed_by: 'starter' },
    { room_code: 'preview', type: 'cat', x: 4, y: 4, rotation: 0, z_index: 3, placed_by: 'starter' },
  ];
  return list.map((o, i) => ({ ...o, id: `preview2d-${i}` }));
}
