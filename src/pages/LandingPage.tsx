import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PixelIcon } from '../components/PixelIcon';
import { RoomCanvas } from '../components/RoomCanvas';
import { create2DPreviewObjects, parseRoomCodeInput } from '../data/catalog';
import { DEFAULT_ROOM_STYLE } from '../data/roomThemes';
import { createRoom, getRecentRooms, removeRecentRoom } from '../lib/roomService';
import { isSupabaseConfigured } from '../lib/supabase';
import type { RecentRoom } from '../types/room';
import { getTimeOfDayPeriod } from '../utils/timezones';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [roomName, setRoomName] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentRooms, setRecentRooms] = useState<RecentRoom[]>(() => getRecentRooms());

  const previewObjects = useMemo(() => create2DPreviewObjects(), []);
  const localPeriod = getTimeOfDayPeriod(new Date().getHours());

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const room = await createRoom(roomName);
      navigate(`/room/${room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not create room');
      setCreating(false);
    }
  }

  function handleJoinSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = parseRoomCodeInput(joinInput);
    if (code.length < 4) {
      setError('paste a valid room link or code');
      return;
    }
    navigate(`/room/${code}`);
  }

  function handleForgetRoom(code: string) {
    setRecentRooms(removeRecentRoom(code));
  }

  return (
    <div className="landing-page">
      <div className="landing-shell">
        <div className="landing-hero-card">
          <div className="landing-left">
            <div className="brand-pill">
              <PixelIcon name="heart" size={13} />
              <span>{isSupabaseConfigured ? 'live sync ready' : 'cozy 3D room · pastel edition'}</span>
            </div>

            <h1 className="landing-title">snuggle room</h1>
            <p className="landing-tagline">
              a tiny pastel corner for far away friends. snap 4-cut photobooth strips together,
              decorate your 3D room, seal timed letters, and hang out across timezones.
            </p>

            <div className="feature-pills-row" aria-label="room features">
              <span className="mini-feature-pill is-highlight">
                <PixelIcon name="camera" size={13} /> together photobooth
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="laptop" size={13} /> laptop hangout
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="pencil" size={13} /> 3D room
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="clock" size={13} /> time zone clocks
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="letter" size={13} /> timed letters
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="capsule" size={13} /> time capsules
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="pin" size={13} /> bucket list
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="brush" size={13} /> shared easel
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="puzzle" size={13} /> jigsaw
              </span>
              <span className="mini-feature-pill">
                <PixelIcon name="music" size={13} /> cozy lo-fi
              </span>
            </div>

            <form className="create-form" onSubmit={(e) => void handleCreateRoom(e)}>
              <input
                type="text"
                className="cozy-input"
                placeholder="name your room (optional, e.g. strawberry corner)"
                maxLength={36}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
              />
              <button type="submit" className="btn-primary" disabled={creating}>
                <PixelIcon name="sparkle" size={16} />
                {creating ? 'building your room...' : 'create a snuggle room'}
              </button>
            </form>

            <form className="join-form" onSubmit={handleJoinSubmit}>
              <input
                type="text"
                className="cozy-input"
                placeholder="already have a link or code? paste it here"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
              />
              <button type="submit" className="btn-secondary">
                join
              </button>
            </form>

            {error && <p className="error-text">{error}</p>}

            <p className="micro-hint">no signup, no download — one private link per room.</p>
          </div>

          <div className="landing-right-col">
            <div className="landing-preview-card">
              <span className="washi-tape-top" aria-hidden="true" />
              <div className="landing-preview-pane" aria-hidden="true">
                <RoomCanvas
                  objects={previewObjects}
                  decorateMode={false}
                  lightingPeriod={localPeriod}
                  style={DEFAULT_ROOM_STYLE}
                  selectedObjectId={null}
                  pendingPlaceType={null}
                  pendingRotation={0}
                  catPurrUntil={0}
                  interactive={false}
                  onSelectObject={() => {}}
                  onMoveObject={() => {}}
                  onPlacePending={() => {}}
                  onInspectObject={() => {}}
                />
              </div>
              <div className="preview-caption-bar">
                <PixelIcon name="cat" size={14} />
                <span>enter any room to explore &amp; decorate in 3D</span>
              </div>
            </div>

            <div className="landing-booth-spotlight">
              <div className="spotlight-strip-mini" aria-hidden="true">
                <span className="mini-frame-box" />
                <span className="mini-frame-box" />
                <span className="mini-frame-box" />
                <span className="mini-frame-box" />
              </div>
              <div className="spotlight-copy">
                <div className="spotlight-title">
                  <PixelIcon name="camera" size={15} /> together 4-cut photobooth
                </div>
                <p>
                  take turns from afar or shoot 2-in-1 split frames side by side, decorate with
                  pixel stickers &amp; city stamps, or pin to your shared photo wall.
                </p>
              </div>
            </div>
          </div>
        </div>

        {recentRooms.length > 0 && (
          <section className="recent-rooms-card" aria-label="recent rooms">
            <div className="recent-header">
              <h2>your recent rooms</h2>
              <span>saved in this browser</span>
            </div>
            <div className="recent-list">
              {recentRooms.map((item) => (
                <div key={item.code} className="recent-row">
                  <Link to={`/room/${item.code}`} className="recent-link">
                    <span className="recent-name">{item.name}</span>
                    <span className="recent-meta">
                      /{item.code}
                      {item.nickname ? ` · as ${item.nickname}` : ''}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="btn-ghost-xs"
                    onClick={() => handleForgetRoom(item.code)}
                    title="remove from recent list"
                  >
                    forget
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
