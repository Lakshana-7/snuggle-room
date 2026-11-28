import React from 'react';
import {
  BED_COLOR_SWATCHES,
  BG_COLOR_SWATCHES,
  DEFAULT_ROOM_STYLE,
  FLOOR_COLOR_SWATCHES,
  ROOM_THEME_PRESETS,
  WALL_COLOR_SWATCHES,
} from '../data/roomThemes';
import type { FloorPattern, RoomStyleConfig, WallPattern } from '../types/room';
import { soundEngine } from '../utils/sound';
import { PixelIcon } from './PixelIcon';

interface RoomStyleModalProps {
  style: RoomStyleConfig | null | undefined;
  onChangeStyle: (next: RoomStyleConfig) => Promise<void>;
  onClose: () => void;
}

export const RoomStyleModal: React.FC<RoomStyleModalProps> = ({
  style,
  onChangeStyle,
  onClose,
}) => {
  const active = style ?? DEFAULT_ROOM_STYLE;

  function patch(partial: Partial<RoomStyleConfig>) {
    soundEngine.click();
    void onChangeStyle({
      ...active,
      presetId: 'custom',
      ...partial,
    });
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title inline-icon-text">
              <PixelIcon name="palette" size={22} /> house &amp; room styles
            </h2>
            <p className="modal-subtitle">
              pick a house vibe or mix &amp; match walls, floors, bedding, and background colors
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="style-section">
          <div className="booth-section-title">house presets</div>
          <div className="preset-cards-grid">
            {ROOM_THEME_PRESETS.map((preset) => {
              const isSelected = active.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`theme-preset-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => {
                    soundEngine.place();
                    void onChangeStyle(preset.style);
                  }}
                >
                  <div className="theme-dots" aria-hidden="true">
                    <span style={{ background: preset.style.wallColor }} />
                    <span style={{ background: preset.style.floorColor }} />
                    <span style={{ background: preset.style.bedColor }} />
                    <span style={{ background: preset.style.bgColor }} />
                  </div>
                  <strong>{preset.name}</strong>
                  <span className="theme-tagline">{preset.tagline}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="style-section">
          <div className="booth-section-title">walls</div>
          <div className="style-row-wrap">
            <div className="preset-chips">
              {(['stripe', 'wainscot', 'solid'] as WallPattern[]).map((pat) => (
                <button
                  key={pat}
                  type="button"
                  className={`preset-chip ${active.wallPattern === pat ? 'is-selected' : ''}`}
                  onClick={() => patch({ wallPattern: pat })}
                >
                  {pat}
                </button>
              ))}
            </div>
            <div className="swatch-row">
              {WALL_COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`swatch-btn ${active.wallColor.toLowerCase() === col.toLowerCase() ? 'is-selected' : ''}`}
                  style={{ background: col }}
                  onClick={() => patch({ wallColor: col })}
                  aria-label={`wall color ${col}`}
                />
              ))}
              <input
                type="color"
                className="color-picker-input"
                value={active.wallColor}
                onChange={(e) => patch({ wallColor: e.target.value })}
                title="custom wall color"
              />
            </div>
          </div>
        </div>

        <div className="style-section">
          <div className="booth-section-title">floor</div>
          <div className="style-row-wrap">
            <div className="preset-chips">
              {(
                [
                  ['wood-stripe', 'wood planks'],
                  ['checker-tile', 'checker tile'],
                  ['tatami', 'tatami'],
                ] as [FloorPattern, string][]
              ).map(([pat, label]) => (
                <button
                  key={pat}
                  type="button"
                  className={`preset-chip ${active.floorPattern === pat ? 'is-selected' : ''}`}
                  onClick={() => patch({ floorPattern: pat })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="swatch-row">
              {FLOOR_COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`swatch-btn ${active.floorColor.toLowerCase() === col.toLowerCase() ? 'is-selected' : ''}`}
                  style={{ background: col }}
                  onClick={() => patch({ floorColor: col })}
                  aria-label={`floor color ${col}`}
                />
              ))}
              <input
                type="color"
                className="color-picker-input"
                value={active.floorColor}
                onChange={(e) => patch({ floorColor: e.target.value })}
                title="custom floor color"
              />
            </div>
          </div>
        </div>

        <div className="style-split-row">
          <div className="style-section">
            <div className="booth-section-title">bedding &amp; rug</div>
            <div className="swatch-row">
              {BED_COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`swatch-btn ${active.bedColor.toLowerCase() === col.toLowerCase() ? 'is-selected' : ''}`}
                  style={{ background: col }}
                  onClick={() => patch({ bedColor: col, accentColor: col })}
                  aria-label={`bedding color ${col}`}
                />
              ))}
              <input
                type="color"
                className="color-picker-input"
                value={active.bedColor}
                onChange={(e) => patch({ bedColor: e.target.value })}
                title="custom bedding color"
              />
            </div>
          </div>

          <div className="style-section">
            <div className="booth-section-title">room backdrop</div>
            <div className="swatch-row">
              {BG_COLOR_SWATCHES.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`swatch-btn ${active.bgColor.toLowerCase() === col.toLowerCase() ? 'is-selected' : ''}`}
                  style={{ background: col }}
                  onClick={() => patch({ bgColor: col })}
                  aria-label={`backdrop color ${col}`}
                />
              ))}
              <input
                type="color"
                className="color-picker-input"
                value={active.bgColor}
                onChange={(e) => patch({ bgColor: e.target.value })}
                title="custom backdrop color"
              />
            </div>
          </div>
        </div>

        <div className="modal-actions" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              soundEngine.rotate();
              void onChangeStyle(DEFAULT_ROOM_STYLE);
            }}
          >
            reset default
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            done
          </button>
        </div>
      </div>
    </div>
  );
};
