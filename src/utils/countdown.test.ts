import { describe, expect, it } from 'vitest';
import { formatCountdown } from './countdown';

describe('countdown', () => {
  it('formats days, hours, minutes when far in the future', () => {
    const now = new Date('2026-11-27T00:00:00Z');
    const target = new Date('2026-11-29T04:15:00Z').toISOString();
    expect(formatCountdown(target, now)).toBe('2d 4h 15m');
  });

  it('formats minutes and seconds when under an hour', () => {
    const now = new Date('2026-11-27T00:00:00Z');
    const target = new Date('2026-11-27T00:12:08Z').toISOString();
    expect(formatCountdown(target, now)).toBe('12m 8s');
  });

  it('returns ready message when unlock time has passed', () => {
    const now = new Date('2026-11-27T00:00:00Z');
    const past = new Date('2026-11-26T23:59:00Z').toISOString();
    expect(formatCountdown(past, now)).toBe('ready to open!');
  });
});
