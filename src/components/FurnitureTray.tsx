import React, { useMemo, useState } from 'react';
import { CATALOG_LIST } from '../data/catalog';
import { getAll3DThumbnails } from '../engine/furniture3D';
import type { ObjectType } from '../types/room';

interface FurnitureTrayProps {
  pendingPlaceType: ObjectType | null;
  onSelectForPlacement: (type: ObjectType | null) => void;
}

export const FurnitureTray: React.FC<FurnitureTrayProps> = ({
  pendingPlaceType,
  onSelectForPlacement,
}) => {
  const [filter, setFilter] = useState<'all' | 'floor' | 'wall'>('all');

  const thumbs = useMemo(
    () => getAll3DThumbnails(CATALOG_LIST.map((i) => i.type)),
    []
  );

  const items = useMemo(() => {
    if (filter === 'all') return CATALOG_LIST;
    return CATALOG_LIST.filter((i) => i.kind === filter);
  }, [filter]);

  return (
    <div className="furniture-tray-panel" role="region" aria-label="3D furniture shelf">
      <div className="furniture-tray-header">
        <span>
          {pendingPlaceType
            ? `tap the floor or a wall to place your ${CATALOG_LIST.find((i) => i.type === pendingPlaceType)?.label}`
            : 'tap any 3D piece to place it in your room'}
        </span>
        <div className="tray-header-right">
          <div className="tray-filter-tabs">
            {(['all', 'floor', 'wall'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                className={`tray-filter-btn ${filter === kind ? 'is-active' : ''}`}
                onClick={() => setFilter(kind)}
              >
                {kind}
              </button>
            ))}
          </div>
          {pendingPlaceType && (
            <button
              type="button"
              className="btn-ghost-xs"
              onClick={() => onSelectForPlacement(null)}
            >
              cancel
            </button>
          )}
        </div>
      </div>

      <div className="furniture-tray-scroll">
        {items.map((item) => {
          const isSelected = pendingPlaceType === item.type;
          return (
            <button
              key={item.type}
              type="button"
              onClick={() => onSelectForPlacement(isSelected ? null : item.type)}
              className={`tray-item ${isSelected ? 'is-active' : ''}`}
              title={`${item.label} (${item.kind})`}
            >
              {thumbs[item.type] && (
                <img src={thumbs[item.type]} alt={item.label} className="tray-thumb" draggable={false} />
              )}
              <span className="tray-item-name">{item.label}</span>
              <span className="tray-item-tag">{item.kind}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
