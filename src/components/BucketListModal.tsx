import React, { useMemo, useState } from 'react';
import type { BucketItem, Member } from '../types/room';
import { soundEngine } from '../utils/sound';

interface BucketListModalProps {
  items: BucketItem[];
  members: Member[];
  currentNickname: string;
  onAddItem: (payload: { text: string; assigned_to: string | null }) => Promise<void>;
  onToggleItem: (id: string, done: boolean) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onClose: () => void;
}

export const BucketListModal: React.FC<BucketListModalProps> = ({
  items,
  members,
  currentNickname,
  onAddItem,
  onToggleItem,
  onDeleteItem,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [filter, setFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [saving, setSaving] = useState(false);

  const doneCount = useMemo(() => items.filter((i) => i.done).length, [items]);
  const filtered = useMemo(() => {
    if (filter === 'todo') return items.filter((i) => !i.done);
    if (filter === 'done') return items.filter((i) => i.done);
    return items;
  }, [items, filter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    try {
      await onAddItem({
        text: text.trim(),
        assigned_to: assignedTo || null,
      });
      soundEngine.place();
      setText('');
      setAssignedTo('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="cozy-modal modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">shared bucket list</h2>
            <p className="modal-subtitle">
              {items.length === 0
                ? 'pin adventures & tiny dreams on the corkboard'
                : `${doneCount} of ${items.length} checked off together`}
            </p>
          </div>
          <button type="button" className="btn-close" onClick={onClose} aria-label="close">
            ✕
          </button>
        </div>

        {items.length > 0 && (
          <div className="bucket-progress-bar" aria-hidden="true">
            <div
              className="bucket-progress-fill"
              style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }}
            />
          </div>
        )}

        <form className="bucket-add-form" onSubmit={(e) => void handleAdd(e)}>
          <input
            type="text"
            className="cozy-input"
            placeholder="add something to do together..."
            maxLength={120}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="bucket-add-row">
            <select
              className="cozy-input"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              aria-label="assign to"
            >
              <option value="">anyone / both</option>
              {members.map((m) => (
                <option key={m.id} value={m.nickname}>
                  assign: {m.nickname}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary" disabled={saving || !text.trim()}>
              {saving ? 'pinning...' : 'pin note'}
            </button>
          </div>
        </form>

        <div className="modal-tabs" style={{ marginTop: 12 }}>
          {(['all', 'todo', 'done'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`tab-pill ${filter === f ? 'is-active' : ''}`}
              onClick={() => {
                soundEngine.click();
                setFilter(f);
              }}
            >
              {f === 'todo' ? 'to do' : f}
            </button>
          ))}
        </div>

        <div className="bucket-list">
          {filtered.length === 0 ? (
            <p className="empty-note">
              {items.length === 0
                ? `nothing pinned yet — add the first dream, ${currentNickname}!`
                : 'nothing in this filter yet.'}
            </p>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className={`bucket-row ${item.done ? 'is-done' : ''}`}>
                <label className="bucket-check-label">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) => {
                      const nextDone = e.target.checked;
                      if (nextDone) soundEngine.check();
                      else soundEngine.click();
                      void onToggleItem(item.id, nextDone);
                    }}
                  />
                  <span className="bucket-text">{item.text}</span>
                </label>

                <div className="bucket-row-meta">
                  {item.assigned_to && <span className="assignee-pill">@{item.assigned_to}</span>}
                  <span className="added-by-tag">by {item.added_by}</span>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() => {
                      soundEngine.remove();
                      void onDeleteItem(item.id);
                    }}
                    title="remove"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
