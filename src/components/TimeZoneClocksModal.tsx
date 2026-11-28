import React, { useMemo, useState } from 'react';
import type { Member } from '../types/room';
import {
  formatDayInZone,
  formatOffsetDiff,
  formatTimeInZone,
  getBrowserTimezone,
  getHourInZone,
  getTimeOfDayPeriod,
  getTimezoneOptions,
  shortCityName,
} from '../utils/timezones';
import { PixelIcon } from './PixelIcon';

interface TimeZoneClocksModalProps {
  members: Member[];
  currentMemberId: string | null;
  now: Date;
  onUpdateMyTimezone: (timezone: string) => Promise<void>;
  onClose: () => void;
}

export const TimeZoneClocksModal: React.FC<TimeZoneClocksModalProps> = ({
  members,
  currentMemberId,
  now,
  onUpdateMyTimezone,
  onClose,
}) => {
  const myMember = members.find((m) => m.id === currentMemberId) ?? null;
  const baseTimezone = myMember?.timezone ?? getBrowserTimezone();
  const [editingTz, setEditingTz] = useState(myMember?.timezone ?? baseTimezone);
  const [saving, setSaving] = useState(false);

  const tzOptions = useMemo(() => getTimezoneOptions(), []);

  async function handleSaveTimezone(nextTz: string) {
    setEditingTz(nextTz);
    setSaving(true);
    try {
      await onUpdateMyTimezone(nextTz);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">time zone clocks</h2>
            <p className="modal-subtitle">checking in across the miles</p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        {members.length === 0 ? (
          <p className="empty-note">no one has checked into this room yet.</p>
        ) : (
          <div className="clock-grid">
            {members.map((member) => {
              const hour = getHourInZone(now, member.timezone);
              const period = getTimeOfDayPeriod(hour);
              const skyIcon = period === 'night' ? 'moon' : period === 'golden' ? 'sunset' : 'sun';
              const skyLabel =
                period === 'night' ? 'night' : period === 'golden' ? 'golden hr' : 'daytime';
              const isMe = member.id === currentMemberId;

              return (
                <div key={member.id} className={`clock-card period-${period}`}>
                  <div className="clock-card-top">
                    <span className="member-badge">
                      <PixelIcon name={member.avatar} size={18} />
                      <strong>{member.nickname}</strong>
                      {isMe && <span className="you-tag">you</span>}
                    </span>
                    <span className="sky-pill">
                      <PixelIcon name={skyIcon} size={13} /> {skyLabel}
                    </span>
                  </div>

                  <div className="clock-big-time">{formatTimeInZone(now, member.timezone)}</div>
                  <div className="clock-meta-row">
                    <span>{shortCityName(member.timezone).toLowerCase()}</span>
                    <span>{formatDayInZone(now, member.timezone)}</span>
                  </div>
                  {!isMe && (
                    <div className="clock-diff">
                      {formatOffsetDiff(now, member.timezone, baseTimezone)} from you
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {myMember && (
          <div className="tz-editor-box">
            <label htmlFor="my-tz-select" className="field-label">
              your timezone {saving ? '(saving...)' : ''}
            </label>
            <select
              id="my-tz-select"
              className="cozy-input"
              value={editingTz}
              onChange={(e) => void handleSaveTimezone(e.target.value)}
            >
              {tzOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
};
