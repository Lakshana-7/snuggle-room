import React from 'react';
import type { Member } from '../types/room';
import { formatTimeInZone, getHourInZone, getTimeOfDayPeriod } from '../utils/timezones';
import { PixelIcon } from './PixelIcon';

interface ClockStripProps {
  members: Member[];
  currentMemberId?: string | null;
  onlineMemberIds?: string[];
  now: Date;
  onOpenClocks: () => void;
}

export const ClockStrip: React.FC<ClockStripProps> = ({
  members,
  currentMemberId = null,
  onlineMemberIds = [],
  now,
  onOpenClocks,
}) => {
  if (members.length === 0) return null;
  const onlineSet = new Set(onlineMemberIds);

  return (
    <button
      type="button"
      onClick={onOpenClocks}
      className="clock-strip"
      title="open time zone clocks"
    >
      {members.slice(0, 4).map((m) => {
        const period = getTimeOfDayPeriod(getHourInZone(now, m.timezone));
        const periodIcon = period === 'night' ? 'moon' : period === 'golden' ? 'sunset' : 'sun';
        const isOnline = m.id === currentMemberId || onlineSet.has(m.id);
        return (
          <span key={m.id} className="clock-strip-chip">
            {isOnline && <span className="online-dot" title="online now" />}
            <PixelIcon name={m.avatar} size={15} />
            <span className="clock-strip-name">{m.nickname}</span>
            <span className="clock-strip-time">
              <PixelIcon name={periodIcon} size={13} /> {formatTimeInZone(now, m.timezone)}
            </span>
          </span>
        );
      })}
      {members.length > 4 && <span className="clock-strip-more">+{members.length - 4}</span>}
    </button>
  );
};
