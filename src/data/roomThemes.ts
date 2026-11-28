import type { RoomStyleConfig } from '../types/room';

export interface RoomThemePreset {
  id: string;
  name: string;
  tagline: string;
  style: RoomStyleConfig;
}

// Default theme: Pastel Pink!
export const DEFAULT_ROOM_STYLE: RoomStyleConfig = {
  presetId: 'pastel-pink',
  wallColor: '#F6D4DF',
  floorColor: '#DFB69E',
  bedColor: '#E38FA8',
  accentColor: '#F3B4C7',
  bgColor: '#FBEAF0',
  floorPattern: 'wood-stripe',
  wallPattern: 'wainscot',
};

export const ROOM_THEME_PRESETS: RoomThemePreset[] = [
  {
    id: 'pastel-pink',
    name: 'pastel pink',
    tagline: 'blush strawberry walls, soft oak & dusty rose',
    style: DEFAULT_ROOM_STYLE,
  },
  {
    id: 'strawberry-studio',
    name: 'strawberry milk',
    tagline: 'candy blush walls, checker tiles & berry accents',
    style: {
      presetId: 'strawberry-studio',
      wallColor: '#F7C8D5',
      floorColor: '#E8C5CF',
      bedColor: '#D67C96',
      accentColor: '#F4A6BE',
      bgColor: '#FDF0F4',
      floorPattern: 'checker-tile',
      wallPattern: 'stripe',
    },
  },
  {
    id: 'peach-cottage',
    name: 'peach cottage',
    tagline: 'warm peach walls & olive bedding',
    style: {
      presetId: 'peach-cottage',
      wallColor: '#F2B49A',
      floorColor: '#C58C5A',
      bedColor: '#7B8D58',
      accentColor: '#EE9B82',
      bgColor: '#F4ECD8',
      floorPattern: 'wood-stripe',
      wallPattern: 'stripe',
    },
  },
  {
    id: 'matcha-loft',
    name: 'matcha & rose',
    tagline: 'sage walls, bamboo tatami & pink accents',
    style: {
      presetId: 'matcha-loft',
      wallColor: '#C9D6B8',
      floorColor: '#D6B688',
      bedColor: '#DF95A4',
      accentColor: '#8EA573',
      bgColor: '#F2EFE4',
      floorPattern: 'tatami',
      wallPattern: 'wainscot',
    },
  },
  {
    id: 'lavender-attic',
    name: 'lavender cloud',
    tagline: 'lilac walls & warm walnut planks',
    style: {
      presetId: 'lavender-attic',
      wallColor: '#D9C7E8',
      floorColor: '#A98474',
      bedColor: '#B589C4',
      accentColor: '#E5B4CE',
      bgColor: '#F4EEF9',
      floorPattern: 'wood-stripe',
      wallPattern: 'stripe',
    },
  },
  {
    id: 'cream-linen',
    name: 'cream linen',
    tagline: 'soft vanilla cream walls & honey wood',
    style: {
      presetId: 'cream-linen',
      wallColor: '#EFE4D1',
      floorColor: '#B98C64',
      bedColor: '#C48A78',
      accentColor: '#E4BA98',
      bgColor: '#F5EDE0',
      floorPattern: 'wood-stripe',
      wallPattern: 'wainscot',
    },
  },
];

export const WALL_COLOR_SWATCHES = [
  '#F6D4DF', // pastel pink
  '#F7C8D5', // strawberry blush
  '#F2B49A', // warm peach
  '#D9C7E8', // lavender
  '#C9D6B8', // matcha sage
  '#B8D4E3', // sky blue
  '#EFE4D1', // linen cream
  '#F2D6B3', // warm sand
];

export const FLOOR_COLOR_SWATCHES = [
  '#DFB69E', // soft blush oak
  '#D6B688', // pale bamboo
  '#C58C5A', // honey oak
  '#E8C5CF', // pink checker
  '#A98474', // cocoa walnut
  '#9AA899', // slate stone
];

export const BED_COLOR_SWATCHES = [
  '#E38FA8', // dusty rose
  '#D67C96', // strawberry berry
  '#7B8D58', // olive
  '#B589C4', // lilac
  '#6D859E', // slate blue
  '#D88D82', // coral
];

export const BG_COLOR_SWATCHES = [
  '#FBEAF0', // pastel pink
  '#FDF0F4', // strawberry milk
  '#F4EEF9', // lavender mist
  '#F4ECD8', // classic cream
  '#F2EFE4', // warm oat
  '#E8EFF2', // morning sky
];

/**
 * Shifts a #RRGGBB hex color lighter (+amount) or darker (-amount) in [-1, 1].
 */
export function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return hex;

  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;

  if (amount >= 0) {
    r = Math.round(r + (255 - r) * amount);
    g = Math.round(g + (255 - g) * amount);
    b = Math.round(b + (255 - b) * amount);
  } else {
    const f = 1 + amount;
    r = Math.round(r * f);
    g = Math.round(g * f);
    b = Math.round(b * f);
  }

  const toHex = (v: number) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
