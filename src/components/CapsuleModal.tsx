import React, { useEffect, useState } from 'react';
import type { Capsule } from '../types/room';
import {
  addDaysDate,
  formatCountdown,
  formatShortDate,
  toDatetimeLocalValue,
} from '../utils/countdown';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface CapsuleModalProps {
  capsules: Capsule[];
  currentNickname: string;
  onCreateCapsule: (payload: { content: string; unlock_at: string }) => Promise<void>;
  onRefreshCapsules: () => Promise<void>;
  onClose: () => void;
}

type CapsulePreset = 'week' | 'month' | 'halfyear' | 'year' | 'custom';

export const CapsuleModal: React.FC<CapsuleModalProps> = ({
  capsules,
  currentNickname,
  onCreateCapsule,
  onRefreshCapsules,
  onClose,
}) => {
  const [content, setContent] = useState('');
  const [preset, setPreset] = useState<CapsulePreset>('month');
  const [customDate, setCustomDate] = useState(() => toDatetimeLocalValue(addDaysDate(90)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date();
      setNow(current);
      const justUnlocked = capsules.some(
        (c) => !c.is_unlocked && new Date(c.unlock_at).getTime() <= current.getTime()
      );
      if (justUnlocked) {
        void onRefreshCapsules();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [capsules, onRefreshCapsules]);

  function resolveUnlockIso(): string {
    if (preset === 'week') return addDaysDate(7).toISOString();
    if (preset === 'month') return addDaysDate(30).toISOString();
    if (preset === 'halfyear') return addDaysDate(180).toISOString();
    if (preset === 'year') return addDaysDate(365).toISOString();
    const parsed = new Date(customDate);
    return Number.isNaN(parsed.getTime()) ? addDaysDate(30).toISOString() : parsed.toISOString();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) {
      setError('write a wish, memory, or manifestation to seal away');
      return;
    }
    const unlockIso = resolveUnlockIso();
    if (new Date(unlockIso).getTime() <= Date.now() + 5000) {
      setError('pick a future date so the capsule stays sealed for later');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onCreateCapsule({ content: content.trim(), unlock_at: unlockIso });
      soundEngine.seal();
      setContent('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not seal capsule');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">time capsule shelf</h2>
            <p className="modal-subtitle">
              seal memories &amp; manifestations in jars until their unlock date
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <form className="capsule-compose" onSubmit={(e) => void handleSubmit(e)}>
          <label htmlFor="capsule-body" className="field-label">
            seal a new capsule as {currentNickname}
          </label>
          <textarea
            id="capsule-body"
            className="cozy-textarea"
            rows={3}
            placeholder="by this time next year, i hope we..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <div className="preset-chips" style={{ marginTop: 8 }}>
            {(
              [
                ['week', '1 week'],
                ['month', '1 month'],
                ['halfyear', '6 months'],
                ['year', '1 year'],
                ['custom', 'custom date'],
              ] as [CapsulePreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`preset-chip ${preset === key ? 'is-selected' : ''}`}
                onClick={() => setPreset(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <input
              type="datetime-local"
              className="cozy-input"
              style={{ marginTop: 8 }}
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
            />
          )}

          {error && <p className="error-text">{error}</p>}

          <button
            type="submit"
            className="btn-primary full-width"
            style={{ marginTop: 10 }}
            disabled={saving}
          >
            <PixelIcon name="capsule" size={16} />
            {saving ? 'sealing jar...' : 'seal on the shelf'}
          </button>
        </form>

        <div className="capsules-list">
          {capsules.length === 0 ? (
            <p className="empty-note">the shelf is waiting for your first time capsule.</p>
          ) : (
            capsules.map((cap) => (
              <article
                key={cap.id}
                className={`capsule-card ${cap.is_unlocked ? 'is-open' : 'is-locked'}`}
              >
                <div className="capsule-head">
                  <span className="inline-icon-text">
                    <PixelIcon name={cap.is_unlocked ? 'capsule' : 'lock'} size={15} />
                    by <strong>{cap.author}</strong>
                  </span>
                  <span className="letter-date">
                    {cap.is_unlocked
                      ? `opened ${formatShortDate(cap.unlock_at)}`
                      : `opens ${formatShortDate(cap.unlock_at)}`}
                  </span>
                </div>

                {cap.is_unlocked && cap.content !== null ? (
                  <p className="letter-body">{cap.content}</p>
                ) : (
                  <div className="countdown-pill" style={{ marginTop: 8 }}>
                    sealed · {formatCountdown(cap.unlock_at, now)} left
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
