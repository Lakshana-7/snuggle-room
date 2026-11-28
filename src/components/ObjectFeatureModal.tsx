import React from 'react';
import { OBJECT_CATALOG } from '../data/catalog';
import type { RoomObject } from '../types/room';

interface ObjectFeatureModalProps {
  object: RoomObject;
  onClose: () => void;
  onEnterDecorateMode: () => void;
}

export const ObjectFeatureModal: React.FC<ObjectFeatureModalProps> = ({
  object,
  onClose,
  onEnterDecorateMode,
}) => {
  const meta = OBJECT_CATALOG[object.type];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal feature-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="phase-pill">phase {meta.phase}</span>
            <h2 className="modal-title">{meta.featureTitle}</h2>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        <p className="feature-description">{meta.featureSubtitle}</p>

        <div className="feature-meta-box">
          <span>placed by {object.placed_by === 'starter' ? 'room starter' : object.placed_by}</span>
          <span>want to move or rotate it?</span>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              onClose();
              onEnterDecorateMode();
            }}
          >
            decorate room
          </button>
          <button type="button" className="btn-primary" onClick={onClose}>
            back to room
          </button>
        </div>
      </div>
    </div>
  );
};
