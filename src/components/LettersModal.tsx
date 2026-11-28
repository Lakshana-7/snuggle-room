import React, { useEffect, useState } from 'react';
import type { Letter, Member } from '../types/room';
import {
  addDaysDate,
  formatCountdown,
  formatShortDateTime,
  toDatetimeLocalValue,
} from '../utils/countdown';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface LettersModalProps {
  letters: Letter[];
  members: Member[];
  currentNickname: string;
  onCreateLetter: (payload: {
    to_member: string;
    content: string;
    unlock_at: string;
  }) => Promise<void>;
  onRefreshLetters: () => Promise<void>;
  onClose: () => void;
}

type UnlockPreset = 'now' | 'tomorrow' | 'week' | 'month' | 'custom';

export const LettersModal: React.FC<LettersModalProps> = ({
  letters,
  members,
  currentNickname,
  onCreateLetter,
  onRefreshLetters,
  onClose,
}) => {
  const [tab, setTab] = useState<'inbox' | 'write'>(letters.length === 0 ? 'write' : 'inbox');
  const [toMember, setToMember] = useState('everyone');
  const [content, setContent] = useState('');
  const [preset, setPreset] = useState<UnlockPreset>('now');
  const [customDate, setCustomDate] = useState(() => toDatetimeLocalValue(addDaysDate(3)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  // Live 1-second countdown tick + auto-refresh when a locked letter crosses its unlock time
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date();
      setNow(current);
      const justUnlocked = letters.some(
        (l) => !l.is_unlocked && new Date(l.unlock_at).getTime() <= current.getTime()
      );
      if (justUnlocked) {
        void onRefreshLetters();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [letters, onRefreshLetters]);

  function resolveUnlockIso(): string {
    if (preset === 'now') return new Date().toISOString();
    if (preset === 'tomorrow') return addDaysDate(1).toISOString();
    if (preset === 'week') return addDaysDate(7).toISOString();
    if (preset === 'month') return addDaysDate(30).toISOString();
    const parsed = new Date(customDate);
    return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) {
      setError('write a little note before sealing');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreateLetter({
        to_member: toMember,
        content: content.trim(),
        unlock_at: resolveUnlockIso(),
      });
      soundEngine.seal();
      setContent('');
      setTab('inbox');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not send letter');
    } finally {
      setSaving(false);
    }
  }

  const unlockedCount = letters.filter((l) => l.is_unlocked).length;
  const lockedCount = letters.length - unlockedCount;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">desk letters</h2>
            <p className="modal-subtitle">
              {unlockedCount} open · {lockedCount} sealed for later
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`tab-pill ${tab === 'inbox' ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.click();
              setTab('inbox');
            }}
          >
            mailbox ({letters.length})
          </button>
          <button
            type="button"
            className={`tab-pill ${tab === 'write' ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.click();
              setTab('write');
            }}
          >
            <PixelIcon name="pencil" size={14} /> write a letter
          </button>
        </div>

        {tab === 'write' ? (
          <form className="compose-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="form-row-inline">
              <div className="form-col">
                <label htmlFor="letter-to" className="field-label">
                  to
                </label>
                <select
                  id="letter-to"
                  className="cozy-input"
                  value={toMember}
                  onChange={(e) => setToMember(e.target.value)}
                >
                  <option value="everyone">everyone in the room</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.nickname}>
                      {m.nickname}
                      {m.nickname === currentNickname ? ' (note to self)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-col">
                <span className="field-label">from</span>
                <div className="static-chip">{currentNickname}</div>
              </div>
            </div>

            <div className="form-group">
              <span className="field-label">when should it unlock?</span>
              <div className="preset-chips">
                {(
                  [
                    ['now', 'open now'],
                    ['tomorrow', 'tomorrow'],
                    ['week', 'in 1 week'],
                    ['month', 'in 1 month'],
                    ['custom', 'pick date'],
                  ] as [UnlockPreset, string][]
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
            </div>

            <div className="form-group">
              <label htmlFor="letter-body" className="field-label">
                your letter
              </label>
              <textarea
                id="letter-body"
                className="cozy-textarea"
                rows={5}
                placeholder="dear friend, i was thinking about..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>

            {error && <p className="error-text">{error}</p>}

            <button type="submit" className="btn-primary full-width" disabled={saving}>
              {saving ? 'sealing envelope...' : preset === 'now' ? 'send letter' : 'seal with unlock date'}
            </button>
          </form>
        ) : (
          <div className="letters-list">
            {letters.length === 0 ? (
              <div className="empty-box">
                <p>no letters on the desk yet.</p>
                <button type="button" className="btn-secondary" onClick={() => setTab('write')}>
                  write the first letter
                </button>
              </div>
            ) : (
              letters.map((letter) => (
                <article
                  key={letter.id}
                  className={`letter-card ${letter.is_unlocked ? 'is-open' : 'is-locked'}`}
                >
                  <div className="letter-card-head">
                    <span>
                      from <strong>{letter.from_member}</strong> → <strong>{letter.to_member}</strong>
                    </span>
                    <span className="letter-date">{formatShortDateTime(letter.created_at)}</span>
                  </div>

                  {letter.is_unlocked && letter.content !== null ? (
                    <p className="letter-body">{letter.content}</p>
                  ) : (
                    <div className="letter-locked-state">
                      <span className="seal-icon">
                        <PixelIcon name="letter" size={20} />
                        <PixelIcon name="lock" size={15} />
                      </span>
                      <div>
                        <strong>sealed until {formatShortDateTime(letter.unlock_at)}</strong>
                        <div className="countdown-pill">
                          unlocks in {formatCountdown(letter.unlock_at, now)}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
