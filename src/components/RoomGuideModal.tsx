import React from 'react';
import { PixelIcon, type PixelIconName } from './PixelIcon';

interface RoomGuideModalProps {
  onClose: () => void;
}

const GUIDE_ITEMS: { icon: PixelIconName; title: string; desc: string }[] = [
  { icon: 'camera', title: 'photo booth', desc: 'snap 4-cut/8-cut strips or upload photos, decorate with stickers & pin to the photo wall' },
  { icon: 'laptop', title: 'call laptop', desc: 'jump into a group video hangout or pin a shared call link' },
  { icon: 'brush', title: 'art easel', desc: 'doodle together on a shared real-time sketchbook' },
  { icon: 'puzzle', title: 'puzzle table', desc: 'upload a photo or pick a strip to solve a shared jigsaw' },
  { icon: 'letter', title: 'wood desk', desc: 'write & open timed letters with unlock dates' },
  { icon: 'capsule', title: 'wall shelf', desc: 'seal time capsules & manifestations for future dates' },
  { icon: 'pin', title: 'corkboard', desc: 'pin shared bucket list adventures & tick them off' },
  { icon: 'clock', title: 'wall clocks', desc: 'check every friend’s local time & difference' },
  { icon: 'window', title: 'sun window', desc: 'shift room lighting between auto, day, golden hour, and night' },
  { icon: 'cat', title: 'black cat', desc: 'give a gentle pet for purrs & hearts' },
  { icon: 'pencil', title: 'decorate mode', desc: 'drag, drop, rotate (R), or remove (Del) anything in real time' },
];

export const RoomGuideModal: React.FC<RoomGuideModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">every object is a feature</h2>
            <p className="modal-subtitle">click things around your snuggle room to explore</p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <div className="guide-list">
          {GUIDE_ITEMS.map((item) => (
            <div key={item.title} className="guide-row">
              <span className="guide-icon">
                <PixelIcon name={item.icon} size={22} />
              </span>
              <div>
                <strong>{item.title}</strong>
                <div className="guide-desc">{item.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="modal-actions" style={{ marginTop: 16 }}>
          <button type="button" className="btn-primary" onClick={onClose}>
            got it
          </button>
        </div>
      </div>
    </div>
  );
};
