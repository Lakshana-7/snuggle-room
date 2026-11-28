import { describe, expect, it } from 'vitest';
import { DEFAULT_ROOM_STYLE, ROOM_THEME_PRESETS, shadeHex } from './roomThemes';

describe('roomThemes', () => {
  it('provides valid hex colors across all house presets', () => {
    expect(ROOM_THEME_PRESETS.length).toBeGreaterThanOrEqual(5);
    expect(ROOM_THEME_PRESETS[0].style).toEqual(DEFAULT_ROOM_STYLE);
    for (const preset of ROOM_THEME_PRESETS) {
      expect(preset.style.wallColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(preset.style.floorColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(preset.style.bedColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(preset.style.bgColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('shades hex colors lighter and darker safely', () => {
    const lighter = shadeHex('#808080', 0.5);
    const darker = shadeHex('#808080', -0.5);
    expect(lighter).toBe('#c0c0c0');
    expect(darker).toBe('#404040');
  });
});
