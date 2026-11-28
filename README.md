# snuggle room

A cozy isometric pixel-art room website where friends (or couples) share a private space via one link — no signup, no download.

## Features (Phases 1–4)

- **Landing page (`/`)**: photobooth spotlight, feature overview, create a snuggle room with a random 10-character code, paste a link/code to join, and browse recent rooms saved in `localStorage`.
- **No-signup join flow (`/room/:code`)**: join with a nickname, custom pixel-art badge, and auto-detected local timezone.
- **Isometric pixel-art room**: hand-crafted pixel sprites on HTML5 Canvas with custom `16×16` pixel-art SVG UI icons (`PixelIcon`).
- **Phase 1 — Decorate & Time Zone Clocks**: floor/wall tray filters, drag & drop across the isometric grid, rotate (`R`), remove (`Del`), live member clock strip, and full timezone clocks modal.
- **Phase 2 — Async Keepsakes**:
  - **Desk Letters**: write timed letters locked until `unlock_at` (enforced via RLS + server RPC).
  - **Time Capsule Shelf**: seal memories and manifestations in jars with live countdowns.
  - **Shared Bucket List (Corkboard)**: pin adventures, assign to members, filter, and check off together.
- **Phase 3 — Photobooth & Laptop Hangout**:
  - **Photobooth & Photo Wall**: 4-cut strip, 8-cut double strip, 2×2 grid, and 4×6 postcard layouts across `strip`, `4:6`, `1:1`, and `3:4` ratios; webcam countdown capture or multi-photo upload; filters, frames, draggable/resizable/rotatable pixel stickers, caption fonts, PNG export, and room Photo Wall.
  - **Laptop Hangout Corner**: one-click room-scoped Jitsi Meet call (with in-page embed option) or pin any Google Meet / Zoom / Discord link for everyone in the room.
- **Phase 4 — Realtime Play**:
  - **Shared Art Easel**: collaborative drawing canvas with color swatches, brush sizes, undo/clear, PNG download, and pin-to-photo-wall.
  - **Shared Jigsaw Table**: turn a starter illustration, uploaded photo, or Photo Wall strip into a 3×3, 4×4, or 5×5 jigsaw puzzle synced per room.
- **Cozy lo-fi music & ambience**: procedural Web Audio lo-fi chords, felt-piano notes, rain ambience, and room sound effects.

## Getting Started

```bash
npm install
npm run dev
```

## Connecting Supabase

1. Create a Supabase project and run [supabase/schema.sql](./supabase/schema.sql) in the SQL Editor.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Restart `npm run dev`.

## Deploying to Vercel

[vercel.json](./vercel.json) includes the SPA rewrite so refreshing `/room/:code` works directly.
