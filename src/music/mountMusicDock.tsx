import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { MusicDock } from "./MusicDock";

function getRoomId(): string | null {
  const path = window.location.pathname.replace(/\/+$/, "");
  const m = path.match(/\/room\/([^/?#]+)/);
  if (m) return m[1];
  const last = path.split("/").filter(Boolean).pop();
  return last || null;
}

function getNickname(): string {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (/nick|display.?name|user.?name/i.test(k)) {
        const v = (localStorage.getItem(k) || "").replace(/^"|"$/g, "");
        if (v && v.length < 40 && !v.startsWith("{") && !v.startsWith("[")) return v;
      }
    }
  } catch {}
  return "a friend";
}

function Root() {
  const [roomId, setRoomId] = useState<string | null>(getRoomId());
  useEffect(() => {
    const t = setInterval(() => setRoomId(prev => { const n = getRoomId(); return n === prev ? prev : n; }), 500);
    return () => clearInterval(t);
  }, []);
  if (!roomId) return null;
  return <MusicDock key={roomId} roomId={roomId} nickname={getNickname()} />;
}

export function mountMusicDock() {
  const el = document.createElement("div");
  document.body.appendChild(el);
  createRoot(el).render(<Root />);
  console.log("[music] mounted");
}