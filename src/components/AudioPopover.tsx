import React from 'react';
import { PixelIcon } from './PixelIcon';

interface AudioPopoverProps {
  musicPlaying: boolean;
  rainEnabled: boolean;
  sfxEnabled: boolean;
  volume: number;
  onToggleMusic: () => void;
  onToggleRain: () => void;
  onToggleSfx: () => void;
  onChangeVolume: (vol: number) => void;
  onClose: () => void;
}

export const AudioPopover: React.FC<AudioPopoverProps> = ({
  musicPlaying,
  rainEnabled,
  sfxEnabled,
  volume,
  onToggleMusic,
  onToggleRain,
  onToggleSfx,
  onChangeVolume,
  onClose,
}) => {
  return (
    <div className="audio-popover" role="dialog" aria-label="cozy sound mixer">
      <div className="audio-popover-head">
        <span className="inline-icon-text">
          <PixelIcon name="music" size={14} />
          cozy sound mixer
        </span>
        <button type="button" className="btn-ghost-xs" onClick={onClose} aria-label="close">
          ✕
        </button>
      </div>

      <button
        type="button"
        className={`audio-toggle-row ${musicPlaying ? 'is-on' : ''}`}
        onClick={onToggleMusic}
      >
        <span className="inline-icon-text">
          <PixelIcon name="music" size={15} />
          {musicPlaying ? 'lo-fi chords playing' : 'play cozy lo-fi'}
        </span>
        <span className="audio-pill">{musicPlaying ? 'on' : 'off'}</span>
      </button>

      <button
        type="button"
        className={`audio-toggle-row ${rainEnabled ? 'is-on' : ''}`}
        onClick={onToggleRain}
      >
        <span className="inline-icon-text">
          <PixelIcon name="rain" size={15} />
          soft rain ambience
        </span>
        <span className="audio-pill">{rainEnabled ? 'on' : 'off'}</span>
      </button>

      <button
        type="button"
        className={`audio-toggle-row ${sfxEnabled ? 'is-on' : ''}`}
        onClick={onToggleSfx}
      >
        <span className="inline-icon-text">
          <PixelIcon name="bell" size={15} />
          room clicks &amp; purrs
        </span>
        <span className="audio-pill">{sfxEnabled ? 'on' : 'off'}</span>
      </button>

      <label className="volume-row">
        <span>volume</span>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
        />
      </label>
    </div>
  );
};
