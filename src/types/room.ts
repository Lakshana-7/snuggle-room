export type ObjectType =
  | 'bed'
  | 'desk'
  | 'bookshelf'
  | 'rug'
  | 'plant'
  | 'cat'
  | 'tv'
  | 'laptop'
  | 'easel'
  | 'puzzle_table'
  | 'wall_shelf'
  | 'window'
  | 'wall_clock'
  | 'corkboard'
  | 'couch'
  | 'night'
  | 'dresser'
  | 'bear'
  | 'floorlamp'
  | 'bean'
  | 'frameA'
  | 'radio';

export type PlacementKind = 'floor' | 'wall';

export type LightingMode = 'auto' | 'day' | 'golden' | 'night';

export type AvatarId = 'cat' | 'sprout' | 'star' | 'mug' | 'cloud' | 'peach';

export type FloorPattern = 'wood-stripe' | 'checker-tile' | 'tatami';
export type WallPattern = 'stripe' | 'solid' | 'wainscot';

export interface RoomStyleConfig {
  presetId: string;
  wallColor: string;
  floorColor: string;
  bedColor: string;
  accentColor: string;
  bgColor: string;
  floorPattern: FloorPattern;
  wallPattern: WallPattern;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  hangout_url?: string | null;
  style?: RoomStyleConfig | null;
  created_at: string;
}

export interface Member {
  id: string;
  room_code: string;
  nickname: string;
  timezone: string;
  avatar: AvatarId;
  joined_at: string;
}

export interface RoomObject {
  id: string;
  room_code: string;
  type: ObjectType;
  x: number;
  y: number;
  /**
   * Floor objects: rotation in degrees (0..359) or legacy 0/1 (1 => 90 deg).
   * Wall objects: 0 = N/back-left wall (along X), 1 = W/back-right wall (along Y), 2 = S, 3 = E.
   */
  rotation: number;
  z_index: number;
  placed_by: string;
}

export interface Letter {
  id: string;
  room_code: string;
  from_member: string;
  to_member: string;
  /** Server-stripped to null when locked (unlock_at > now). */
  content: string | null;
  unlock_at: string;
  created_at: string;
  is_unlocked: boolean;
}

export interface Capsule {
  id: string;
  room_code: string;
  author: string;
  /** Server-stripped to null when locked (unlock_at > now). */
  content: string | null;
  unlock_at: string;
  created_at: string;
  is_unlocked: boolean;
}

export interface BucketItem {
  id: string;
  room_code: string;
  text: string;
  done: boolean;
  added_by: string;
  assigned_to: string | null;
  created_at: string;
}

export type PhotoboothLayout = 'strip-4' | 'strip-8' | 'grid-2x2' | 'postcard-4x6';
export type PhotoboothAspect = 'strip' | '4:6' | '1:1' | '3:4';
export type PhotoboothFilter = 'natural' | 'warm' | 'bw' | 'peach';
export type BoothFrameStyle = 'cream' | 'peach' | 'rose' | 'lavender' | 'olive' | 'cocoa' | 'check';
export type BoothCaptionFont = 'hand' | 'pixel' | 'clean';
export type BoothStickerKind = 'heart' | 'star' | 'sparkle' | 'tape' | 'flower' | 'cat' | 'date' | 'cities';
export type BoothSlotMode = 'single' | 'split';

export interface BoothSlotEntry {
  mode: BoothSlotMode;
  primaryUrl: string | null;
  primaryBy?: string;
  secondaryUrl?: string | null;
  secondaryBy?: string;
}

export interface BoothSession {
  id: string;
  room_code: string;
  layout: PhotoboothLayout;
  aspect: PhotoboothAspect;
  frame: BoothFrameStyle;
  filter: PhotoboothFilter;
  caption: string;
  caption_font: BoothCaptionFont;
  slots: BoothSlotEntry[];
  stickers: BoothSticker[];
  updated_by: string;
  updated_at: string;
}

export interface BoothSticker {
  id: string;
  kind: BoothStickerKind;
  x: number; // normalized 0..1 on composition canvas
  y: number; // normalized 0..1
  scale: number;
  rotation: number; // radians
  label?: string;
}

export interface RoomPhoto {
  id: string;
  room_code: string;
  storage_path: string;
  layout: string;
  created_at: string;
}

export interface CanvasPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface CanvasStrokeData {
  color: string;
  width: number;
  author: string;
  points: CanvasPoint[];
}

export interface CanvasStroke {
  id: string;
  room_code: string;
  data: CanvasStrokeData;
  created_at: string;
}

export interface PuzzleGame {
  id: string;
  room_code: string;
  image_data: string;
  grid_size: 3 | 4 | 5;
  placements: (number | null)[];
  updated_at: string;
}

export interface RecentRoom {
  code: string;
  name: string;
  nickname?: string;
  lastVisited: string;
}

export interface ObjectCatalogItem {
  type: ObjectType;
  label: string;
  kind: PlacementKind;
  /** Grid footprint width (along X when rotation=0) */
  width: number;
  /** Grid footprint depth (along Y when rotation=0) */
  depth: number;
  /** Floor-flat objects (like rug) render underneath furniture & cats */
  isFlatFloor?: boolean;
  /** Which phase activates this object's dedicated feature */
  phase: 1 | 2 | 3 | 4;
  featureTitle: string;
  featureSubtitle: string;
}
