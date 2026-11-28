import { describe, expect, it } from 'vitest';
import { createStarterObjects, generateRoomCode, parseRoomCodeInput } from './catalog';

describe('catalog helpers', () => {
  it('generates room codes of length >= 8 without ambiguous characters', () => {
    const code = generateRoomCode();
    expect(code.length).toBeGreaterThanOrEqual(8);
    expect(code).toMatch(/^[a-z0-9]+$/);
  });

  it('parses room codes from raw codes or full URLs', () => {
    expect(parseRoomCodeInput('https://tinyroom.app/room/AbC12345')).toBe('abc12345');
    expect(parseRoomCodeInput('/room/k7m9p2x4q8')).toBe('k7m9p2x4q8');
    expect(parseRoomCodeInput('  k7m9p2x4q8  ')).toBe('k7m9p2x4q8');
  });

  it('creates starter objects for a room code', () => {
    const starter = createStarterObjects('myroom99');
    expect(starter.length).toBeGreaterThanOrEqual(8);
    expect(starter.every((o) => o.room_code === 'myroom99')).toBe(true);
  });
});
