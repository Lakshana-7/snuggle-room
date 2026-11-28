import { useCallback, useEffect, useRef, useState } from "react";
import { PixelIcon } from "../components/PixelIcon";
import { loadYouTubeApi, parseYouTubeId, fetchTitle } from "./youtube";
import * as sbModule from "../lib/supabase";
const supabase: any = (sbModule as any).supabase ?? (sbModule as any).default ?? Object.values(sbModule as any).find((v: any) => v && typeof v.channel === "function") ?? null;

type Song = { id: string; videoId: string; title: string; addedBy: string };
type MusicState = { queue: Song[]; index: number; playing: boolean; position: number; syncedAt: number };

const EMPTY: MusicState = { queue: [], index: 0, playing: false, position: 0, syncedAt: Date.now() };
const livePos = (s: MusicState) => s.position + (s.playing ? (Date.now() - s.syncedAt) / 1000 : 0);

const btn: React.CSSProperties = {
  border: "2.5px solid var(--ink-brown, #4d303a)",
  background: "var(--peach, #f6b7cb)",
  color: "var(--ink-brown, #4d303a)",
  borderRadius: 999,
  padding: "6px 14px",
  cursor: "pointer",
  fontWeight: 700,
  boxShadow: "var(--shadow-pixel, 3px 3px 0 #4d303a)",
  fontFamily: "inherit",
};
const primary: React.CSSProperties = {
  ...btn,
  background: "var(--olive, #d67695)",
  color: "#fff9fb",
};
const input: React.CSSProperties = {
  border: "2.5px solid var(--ink-brown, #4d303a)",
  background: "var(--surface-cream, #fff9fb)",
  color: "var(--ink-brown, #4d303a)",
  borderRadius: 14,
  padding: "8px 10px",
  flex: 1,
  minWidth: 0,
  fontFamily: "inherit",
};

export function MusicDock({ roomId, nickname }: { roomId: string; nickname: string }) {
  const [state, setState] = useState<MusicState>(EMPTY);
  const [open, setOpen] = useState(false);
  const [joined, setJoined] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [volume, setVolume] = useState(70);
  const [showVideo, setShowVideo] = useState(false);

  const holderRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const sendRef = useRef<((event: string, payload: any) => void) | null>(null);
  const joinedRef = useRef(false);
  const loadedSongId = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const applyToPlayer = useCallback((s: MusicState) => {
    const p = playerRef.current;
    if (!p || !joinedRef.current) return;
    const song = s.queue[s.index];
    if (!song) { p.stopVideo?.(); loadedSongId.current = null; return; }
    const target = livePos(s);
    if (loadedSongId.current !== song.id) {
      loadedSongId.current = song.id;
      const args = { videoId: song.videoId, startSeconds: target };
      s.playing ? p.loadVideoById(args) : p.cueVideoById(args);
      return;
    }
    const cur = p.getCurrentTime?.() ?? 0;
    if (Math.abs(cur - target) > 3) p.seekTo(target, true);
    s.playing ? p.playVideo() : p.pauseVideo();
  }, []);

  const update = useCallback((changes: Partial<MusicState>) => {
    const cur = stateRef.current;
    const next: MusicState = { ...cur, position: livePos(cur), ...changes, syncedAt: Date.now() };
    stateRef.current = next;
    setState(next);
    applyToPlayer(next);
    try { sendRef.current?.("state", next); } catch {}
  }, [applyToPlayer]);

  // realtime transport: supabase if available, otherwise BroadcastChannel (same browser)
  useEffect(() => {
    let ch: any = null;
    let bc: BroadcastChannel | null = null;

    const handle = (event: string, payload: any) => {
      if (event === "state") {
        const s: MusicState = { ...payload, syncedAt: Date.now() };
        stateRef.current = s;
        setState(s);
        applyToPlayer(s);
      } else if (event === "request") {
        const cur = stateRef.current;
        if (cur.queue.length === 0) return;
        sendRef.current?.("state", { ...cur, position: livePos(cur), syncedAt: Date.now() });
      }
    };

    try {
      if (supabase && typeof supabase.channel === "function") {
        ch = supabase.channel(`music:${roomId}`, { config: { broadcast: { self: false } } });
        ch.on("broadcast", { event: "state" }, ({ payload }: any) => handle("state", payload))
          .on("broadcast", { event: "request" }, () => handle("request", {}))
          .subscribe((status: string) => {
            if (status === "SUBSCRIBED") sendRef.current?.("request", {});
          });
        sendRef.current = (event, payload) => ch.send({ type: "broadcast", event, payload });
      } else {
        bc = new BroadcastChannel(`music:${roomId}`);
        bc.onmessage = m => handle(m.data.event, m.data.payload);
        sendRef.current = (event, payload) => bc!.postMessage({ event, payload });
        sendRef.current("request", {});
      }
    } catch (err) {
      console.warn("[music] realtime setup failed", err);
    }

    return () => {
      try { if (ch) supabase.removeChannel(ch); } catch {}
      try { bc?.close(); } catch {}
      sendRef.current = null;
    };
  }, [roomId, applyToPlayer]);

  const next = () => {
    const cur = stateRef.current;
    if (cur.index + 1 < cur.queue.length) update({ index: cur.index + 1, position: 0, playing: true });
    else update({ playing: false, position: 0 });
  };

  const joinMusic = async () => {
    try {
      await loadYouTubeApi();
      const YT = (window as any).YT;
      playerRef.current = new YT.Player(holderRef.current, {
        width: "260", height: "146",
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: (e: any) => {
            joinedRef.current = true;
            setJoined(true);
            e.target.setVolume(volume);
            applyToPlayer(stateRef.current);
          },
          onStateChange: (e: any) => {
            if (e.data === YT.PlayerState.ENDED) {
              const cur = stateRef.current;
              if (cur.queue[cur.index]?.id === loadedSongId.current) next();
            }
          },
          onError: () => setError("this one can't play here, try another link"),
        },
      });
    } catch {
      setError("couldn't load the YouTube player (blocked by an extension or network?)");
    }
  };

  useEffect(() => () => playerRef.current?.destroy?.(), []);

  // radio hooks: open from the 3D radio, tell the radio when music plays
  useEffect(() => {
    const openIt = () => setOpen(true);
    window.addEventListener("snuggle-open-music", openIt);
    return () => window.removeEventListener("snuggle-open-music", openIt);
  }, []);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("snuggle-music-playing", { detail: state.playing && joined }));
  }, [state.playing, joined]);

  const addSong = async () => {
    const videoId = parseYouTubeId(link);
    if (!videoId) return setError("that doesn't look like a YouTube link");
    setError(""); setLink("");
    const title = await fetchTitle(videoId);
    const song: Song = { id: crypto.randomUUID(), videoId, title, addedBy: nickname };
    const cur = stateRef.current;
    if (cur.queue.length === 0) update({ queue: [song], index: 0, playing: true, position: 0 });
    else update({ queue: [...cur.queue, song] });
  };

  const togglePlay = () => update({ playing: !stateRef.current.playing });

  const removeSong = (id: string) => {
    const cur = stateRef.current;
    const i = cur.queue.findIndex(s => s.id === id);
    if (i === -1) return;
    const queue = cur.queue.filter(s => s.id !== id);
    let index = cur.index;
    if (i < cur.index) index -= 1;
    if (index >= queue.length) index = Math.max(0, queue.length - 1);
    update({ queue, index, ...(i === cur.index ? { position: 0 } : {}) });
  };

  const changeVolume = (v: number) => { setVolume(v); playerRef.current?.setVolume?.(v); };
  const current = state.queue[state.index];

  return (
    <div style={{ position: "fixed", left: 16, bottom: 110, zIndex: 2147483000, display: "flex",
                  flexDirection: "column", gap: 10, alignItems: "flex-start", fontFamily: "inherit", color: "var(--ink-brown, #4d303a)" }}>
      {open && (
        <div style={{ width: 300, maxHeight: "60vh", overflowY: "auto", padding: 14,
                      background: "var(--surface-cream, #fbeaf0)", border: "2.5px solid var(--ink-brown, #4d303a)", borderRadius: 22,
                      boxShadow: "var(--shadow-pixel, 6px 6px 0 #4d303a)", color: "var(--ink-brown, #4d303a)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <strong style={{ fontSize: 18, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <PixelIcon name="music" size={16} /> music corner
            </strong>
            <button style={{ ...btn, padding: "2px 10px" }} onClick={() => setOpen(false)}>x</button>
          </div>

          {!joined && (
            <button style={{ ...primary, display: "inline-flex", alignItems: "center", gap: 6 }} onClick={joinMusic}>
              tap to join music <PixelIcon name="mixer" size={15} />
            </button>
          )}

          {joined && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
              <button style={primary} onClick={togglePlay}>{state.playing ? "pause" : "play"}</button>
              <button style={btn} onClick={next}>next</button>
              <button style={btn} onClick={() => setShowVideo(v => !v)}>{showVideo ? "hide video" : "show video"}</button>
              <input type="range" min={0} max={100} value={volume} style={{ flex: 1, minWidth: 0 }}
                     onChange={e => changeVolume(Number(e.target.value))} />
            </div>
          )}

          <div style={{ display: "flex", gap: 8, marginBottom: 6 }}>
            <input style={input} value={link} placeholder="paste a YouTube link"
                   onChange={e => setLink(e.target.value)}
                   onKeyDown={e => e.key === "Enter" && addSong()} />
            <button style={btn} onClick={addSong}>add</button>
          </div>
          {error && <p style={{ margin: "4px 0" }}>{error}</p>}

          <ol style={{ paddingLeft: 20, margin: "8px 0 0" }}>
            {state.queue.map((s, i) => (
              <li key={s.id} style={{ marginBottom: 6, fontWeight: i === state.index ? 700 : 400 }}>
                {s.title}
                <div style={{ fontSize: 12, opacity: 0.7 }}>
                  added by {s.addedBy}{" "}
                  <button style={{ ...btn, padding: "0 8px", boxShadow: "none" }} onClick={() => removeSong(s.id)}>remove</button>
                </div>
              </li>
            ))}
          </ol>
          {state.queue.length === 0 && <p style={{ opacity: 0.7, margin: "8px 0 0" }}>queue is empty. add the first song!</p>}
        </div>
      )}

      <div style={{
        width: showVideo && joined ? 266 : 0,
        height: showVideo && joined ? 152 : 0,
        overflow: "hidden",
        opacity: showVideo && joined ? 1 : 0,
        pointerEvents: showVideo && joined ? "auto" : "none",
        border: showVideo && joined ? "3px solid #4d303a" : "none",
        borderRadius: 14,
        boxShadow: showVideo && joined ? "4px 4px 0 #4d303a" : "none",
        background: "#000",
      }}>
        <div ref={holderRef} />
      </div>

      <button style={{ ...primary, display: "inline-flex", alignItems: "center", gap: 7 }} onClick={() => setOpen(o => !o)}>
        <PixelIcon name="music" size={15} />
        <span>{current && state.playing ? "now playing" : "music"}</span>
      </button>
    </div>
  );
}