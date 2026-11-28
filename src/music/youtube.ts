let apiPromise: Promise<void> | null = null;

export function loadYouTubeApi(): Promise<void> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise(resolve => {
    const w = window as any;
    if (w.YT?.Player) return resolve();
    w.onYouTubeIframeAPIReady = () => resolve();
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  });
  return apiPromise;
}

export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  try {
    const u = new URL(s);
    if (u.hostname === "youtu.be") return u.pathname.slice(1) || null;
    if (u.hostname.endsWith("youtube.com")) {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      const m = u.pathname.match(/^\/(embed|shorts)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch {}
  return /^[\w-]{11}$/.test(s) ? s : null;
}

export async function fetchTitle(videoId: string): Promise<string> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
    if (!r.ok) return videoId;
    const j = await r.json();
    return j.title || videoId;
  } catch {
    return videoId;
  }
}