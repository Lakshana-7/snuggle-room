import React, { useState } from 'react';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface HangoutModalProps {
  roomCode: string;
  roomName: string;
  hangoutUrl?: string | null;
  onSaveHangoutUrl: (url: string | null) => Promise<void>;
  onClose: () => void;
}

export const HangoutModal: React.FC<HangoutModalProps> = ({
  roomCode,
  roomName,
  hangoutUrl,
  onSaveHangoutUrl,
  onClose,
}) => {
  const defaultJitsiUrl = `https://meet.jit.si/snuggleroom-${roomCode}`;
  const activeUrl = hangoutUrl?.trim() || defaultJitsiUrl;

  const [customInput, setCustomInput] = useState(hangoutUrl ?? '');
  const [embedOpen, setEmbedOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const canEmbed = activeUrl.startsWith('https://meet.jit.si/');

  async function handleSaveCustom(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveHangoutUrl(customInput.trim() || null);
      soundEngine.place();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`cozy-modal ${embedOpen ? 'modal-booth' : 'modal-wide'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 className="modal-title inline-icon-text">
              <PixelIcon name="laptop" size={22} /> laptop hangout corner
            </h2>
            <p className="modal-subtitle">
              jump into a group voice/video call for {roomName}
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="hangout-active-card">
          <div>
            <div className="field-label" style={{ marginBottom: 2 }}>
              {hangoutUrl ? 'pinned room call link' : 'instant room call (no signup)'}
            </div>
            <div className="hangout-url-text">{activeUrl}</div>
          </div>
          <div className="hangout-btn-group">
            <a
              href={activeUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary"
              onClick={() => soundEngine.click()}
            >
              join call
            </a>
            {canEmbed && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  soundEngine.click();
                  setEmbedOpen((v) => !v);
                }}
              >
                {embedOpen ? 'hide embed' : 'open right here'}
              </button>
            )}
          </div>
        </div>

        {embedOpen && canEmbed && (
          <div className="hangout-iframe-wrap">
            <iframe
              title="snuggle room video hangout"
              src={`${activeUrl}#config.prejoinPageEnabled=false`}
              allow="camera; microphone; fullscreen; display-capture"
              className="hangout-iframe"
            />
          </div>
        )}

        <form className="hangout-custom-form" onSubmit={(e) => void handleSaveCustom(e)}>
          <label htmlFor="custom-meet-url" className="field-label">
            or pin your own Google Meet / Zoom / Discord link for everyone
          </label>
          <div className="bucket-add-row">
            <input
              id="custom-meet-url"
              type="url"
              className="cozy-input"
              placeholder="https://meet.google.com/..."
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
            />
            <button type="submit" className="btn-secondary" disabled={saving}>
              {saving ? 'saving...' : 'pin link'}
            </button>
          </div>
          {hangoutUrl && (
            <button
              type="button"
              className="btn-ghost-xs"
              style={{ marginTop: 8 }}
              onClick={() => {
                setCustomInput('');
                void onSaveHangoutUrl(null);
              }}
            >
              reset to instant room call
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
