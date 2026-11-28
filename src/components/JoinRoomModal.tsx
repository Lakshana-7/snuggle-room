import React, { useMemo, useState } from 'react';
import { AVATARS } from '../data/catalog';
import type { AvatarId } from '../types/room';
import { getBrowserTimezone, getTimezoneOptions } from '../utils/timezones';
import { PixelIcon } from './PixelIcon';

interface JoinRoomModalProps {
  roomName: string;
  roomCode: string;
  onJoin: (payload: { nickname: string; timezone: string; avatar: AvatarId }) => Promise<void>;
}

export const JoinRoomModal: React.FC<JoinRoomModalProps> = ({ roomName, roomCode, onJoin }) => {
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('cat');
  const [timezone, setTimezone] = useState(getBrowserTimezone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tzOptions = useMemo(() => getTimezoneOptions(), []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('please pick a nickname first');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onJoin({ nickname: trimmed, timezone, avatar });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not join room');
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop is-solid-blur">
      <form className="cozy-modal join-modal" onSubmit={(e) => void handleSubmit(e)}>
        <div className="join-badge">room · {roomCode}</div>
        <h2 className="modal-title">welcome to {roomName}</h2>
        <p className="modal-subtitle">no signup needed — just tell your friends who&apos;s here.</p>

        <div className="form-group">
          <label htmlFor="nickname-input" className="field-label">
            your nickname
          </label>
          <input
            id="nickname-input"
            type="text"
            className="cozy-input"
            placeholder="e.g. maya, sam, noodle..."
            maxLength={24}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            autoFocus
          />
        </div>

        <div className="form-group">
          <span className="field-label">pick a little badge</span>
          <div className="avatar-picker">
            {AVATARS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`avatar-option ${avatar === a.id ? 'is-selected' : ''}`}
                onClick={() => setAvatar(a.id)}
                title={a.label}
                aria-label={a.label}
              >
                <PixelIcon name={a.id} size={24} />
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="join-tz-select" className="field-label">
            your local time zone (for the wall clocks)
          </label>
          <select
            id="join-tz-select"
            className="cozy-input"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          >
            {tzOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="btn-primary full-width" disabled={submitting}>
          {submitting ? 'stepping inside...' : 'step inside the room'}
        </button>
      </form>
    </div>
  );
};
