import * as THREE from 'three';
import { OBJECT_CATALOG } from '../data/catalog';
import { DEFAULT_ROOM_STYLE, shadeHex } from '../data/roomThemes';
import type { LightingMode, ObjectType, RoomStyleConfig } from '../types/room';

type PartTuple = ['b' | 'c' | 's', number, number, number, number, number, number, string, number?];

const b = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: string,
  emis?: number
): PartTuple => ['b', x, y, z, w, h, d, c, emis];
const cy = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  c: string,
  emis?: number
): PartTuple => ['c', x, y, z, r, h, 0, c, emis];
const sp = (
  x: number,
  y: number,
  z: number,
  r: number,
  c: string,
  emis?: number
): PartTuple => ['s', x, y, z, r, 0, 0, c, emis];
const L4 = (x: number, z: number, s: number, h: number, c: string, y = 0): PartTuple[] =>
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([p, q]) => b(p * x, y, q * z, s, h, s, c));

// Pastel-pink cozy palette
const WOOD = '#B98768';
const WL = '#CFA082';
const WD = '#8C5E44';
const CR = '#FFF8F9';
const LN = '#F8EBEF';
const GD = '#F2CF88';
const DK = '#312529';
const ROSE = '#E38FA8';
const BLUSH = '#F5C4D4';

export interface WallSpecMeta {
  defaultZ: number;
  height: number;
  bothSides?: boolean;
}

export const WALL_META: Partial<Record<ObjectType, WallSpecMeta>> = {
  window: { defaultZ: 1.06, height: 2.25, bothSides: true },
  wall_clock: { defaultZ: 1.85, height: 1.0 },
  wall_shelf: { defaultZ: 1.9, height: 0.85 },
  corkboard: { defaultZ: 1.5, height: 1.35 },
  frameA: { defaultZ: 1.6, height: 1.3 },
};

function getParts(
  type: ObjectType,
  style: RoomStyleConfig,
  period: Exclude<LightingMode, 'auto'>,
  lightsOn = true
): PartTuple[] {
  const bedCol = style.bedColor || ROSE;
  const accentCol = style.accentColor || BLUSH;
  const skyCol =
    period === 'night' ? '#273466' : period === 'golden' ? '#FFB978' : '#BEE8FF';
  const skyEmis = period === 'night' ? 0.35 : period === 'golden' ? 0.58 : 0.45;
  const shadeCol = !lightsOn
    ? '#E8D9DF'
    : period === 'night'
      ? '#FFF0B3'
      : period === 'golden'
        ? '#FFE4A8'
        : '#FFF7DF';
  const shadeEmis = lightsOn ? (period === 'night' ? 0.9 : period === 'golden' ? 0.72 : 0.58) : 0;
  const bulbEmis = lightsOn ? (period === 'night' ? 1.25 : 0.95) : 0;

  switch (type) {
    case 'bed':
      return [
        ...L4(0.9, 1.4, 0.12, 0.1, WD),
        b(0, 0.1, 0, 2, 0.35, 3, WL),
        b(0, 0.45, 0.1, 1.88, 0.22, 2.78, LN),
        b(0, 0.67, 0.45, 1.9, 0.09, 1.9, bedCol),
        b(0, 0.1, -1.44, 2, 1.15, 0.12, CR),
        b(-0.5, 0.67, -1, 0.7, 0.14, 0.45, '#FFFAFC'),
        b(0.5, 0.67, -1, 0.7, 0.14, 0.45, accentCol),
      ];

    case 'desk':
      return [
        ...L4(0.86, 0.38, 0.12, 0.72, WD),
        b(0, 0.72, 0, 1.96, 0.1, 0.96, WL),
        // Envelope / letter stack
        b(0.38, 0.82, 0.08, 0.42, 0.04, 0.28, '#FFF9FB'),
        b(0.38, 0.86, 0.08, 0.12, 0.02, 0.12, '#CE788E'),
        // Cozy lamp
        cy(-0.62, 0.82, -0.15, 0.12, 0.04, WD),
        cy(-0.62, 0.86, -0.15, 0.03, 0.24, WD),
        cy(-0.62, 1.08, -0.15, 0.17, 0.26, period === 'night' ? '#FFF1BA' : '#F8EBEF'),
        // Tucked chair
        b(0, 0, 0.56, 0.56, 0.42, 0.52, accentCol),
      ];

    case 'bookshelf': {
      const p: PartTuple[] = [
        b(0, 0, 0, 0.9, 2.4, 0.9, WOOD),
        b(0, 0.08, 0.38, 0.8, 2.24, 0.1, '#5B3D32'),
      ];
      [0.15, 0.85, 1.55].forEach((y) => {
        p.push(b(0, y, 0.46, 0.82, 0.04, 0.1, WL));
        ['#E38FA8', '#98B486', '#F8EBEF', '#EFA98B', '#8FAAC2'].forEach((c, k) =>
          p.push(b(-0.32 + k * 0.16, y + 0.04, 0.46, 0.12, 0.5 + (k % 3) * 0.07, 0.1, c))
        );
      });
      return p;
    }

    case 'rug':
      return [
        b(0, 0, 0, 3, 0.03, 2, CR),
        b(0, 0.03, 0, 2.6, 0.015, 1.6, accentCol),
        b(0, 0.045, 0, 2.1, 0.015, 1.1, shadeHex(bedCol, 0.28)),
      ];

    case 'plant':
      return [
        cy(0, 0, 0, 0.25, 0.45, '#DF98A6'),
        cy(0, 0.45, 0, 0.28, 0.07, '#ECAAB8'),
        sp(0, 0.95, 0, 0.38, '#7A9B64'),
        sp(0.2, 1.3, 0.1, 0.26, '#8DB075'),
        sp(-0.22, 1.2, -0.1, 0.25, '#8DB075'),
      ];

    case 'cat':
      return [
        sp(0, 0.32, 0, 0.3, DK),
        sp(0, 0.72, 0.12, 0.22, DK),
        b(-0.13, 0.86, 0.1, 0.1, 0.18, 0.06, DK),
        b(0.13, 0.86, 0.1, 0.1, 0.18, 0.06, DK),
        sp(-0.08, 0.75, 0.31, 0.04, '#F5C453'),
        sp(0.08, 0.75, 0.31, 0.04, '#F5C453'),
        sp(0, 0.68, 0.33, 0.03, '#E89BB0'),
        cy(0, 0.05, -0.35, 0.05, 0.5, DK),
      ];

    case 'tv':
      return [
        b(0, 0, 0, 1.9, 0.45, 0.95, WOOD),
        b(0, 0.45, 0, 0.3, 0.08, 0.3, WD),
        b(0, 0.53, 0, 1.5, 0.88, 0.12, '#F4A6BE'),
        b(0, 0.58, 0.07, 1.38, 0.75, 0.02, '#CFE6F2'),
        cy(-0.45, 1.41, 0, 0.04, 0.16, GD),
      ];

    case 'laptop':
      return [
        // Side table
        cy(0, 0, 0, 0.08, 0.55, WD),
        cy(0, 0, 0, 0.26, 0.06, WOOD),
        cy(0, 0.55, 0, 0.42, 0.08, WL),
        // Pastel laptop base + open lid
        b(0, 0.63, 0.05, 0.54, 0.04, 0.4, CR),
        b(0, 0.67, -0.14, 0.54, 0.38, 0.04, '#F4B8C9'),
        b(-0.12, 0.71, -0.11, 0.22, 0.28, 0.02, '#E5F2F8'),
        b(0.12, 0.71, -0.11, 0.22, 0.28, 0.02, '#FCE2EB'),
      ];

    case 'easel':
      return [
        b(-0.22, 0, 0.12, 0.08, 1.35, 0.08, WD),
        b(0.22, 0, 0.12, 0.08, 1.35, 0.08, WD),
        b(0, 0, -0.18, 0.08, 1.45, 0.08, WD),
        b(0, 0.62, 0.08, 0.78, 0.65, 0.06, CR),
        b(0, 0.7, 0.12, 0.64, 0.24, 0.02, '#CFE6F2'),
        b(0, 0.66, 0.12, 0.64, 0.18, 0.02, '#9DB27A'),
        sp(0.15, 1.05, 0.12, 0.07, GD),
      ];

    case 'puzzle_table':
      return [
        ...L4(0.32, 0.32, 0.08, 0.46, WD),
        b(0, 0.46, 0, 0.86, 0.08, 0.86, WL),
        b(0, 0.54, 0, 0.62, 0.03, 0.62, CR),
        b(-0.14, 0.57, -0.14, 0.24, 0.02, 0.24, '#E38FA8'),
        b(0.14, 0.57, -0.14, 0.24, 0.02, 0.24, '#9DB27A'),
        b(-0.14, 0.57, 0.14, 0.24, 0.02, 0.24, '#CFE6F2'),
        b(0.14, 0.57, 0.14, 0.24, 0.02, 0.24, '#F2CF88'),
      ];

    case 'couch':
      return [
        ...L4(1.4, 0.4, 0.12, 0.1, WD),
        b(0, 0.1, 0, 3, 0.4, 1, '#F2C6D4'),
        b(0, 0.5, -0.4, 3, 0.65, 0.2, '#F2C6D4'),
        b(-1.43, 0.5, 0.1, 0.14, 0.4, 0.8, '#E6B2C3'),
        b(1.43, 0.5, 0.1, 0.14, 0.4, 0.8, '#E6B2C3'),
        b(-0.9, 0.5, 0.12, 0.85, 0.18, 0.7, '#F9DCE5'),
        b(0, 0.5, 0.12, 0.85, 0.18, 0.7, '#F9DCE5'),
        b(0.9, 0.5, 0.12, 0.85, 0.18, 0.7, '#F9DCE5'),
        b(-1, 0.68, -0.1, 0.4, 0.4, 0.15, ROSE),
        b(1, 0.68, -0.1, 0.4, 0.4, 0.15, '#98B486'),
      ];

    case 'night':
      return [
        b(0, 0, 0, 0.84, 0.75, 0.84, WOOD),
        b(0, 0.75, 0, 0.92, 0.06, 0.92, WL),
        b(0, 0.35, 0.43, 0.7, 0.25, 0.02, WL),
        cy(0, 0.81, 0, 0.17, 0.4, shadeCol, shadeEmis),
        sp(0, 0.92, 0, 0.1, '#FFFCE6', bulbEmis),
      ];

    case 'dresser':
      return [
        b(0, 0, 0, 2, 0.9, 1, WOOD),
        b(0, 0.9, 0, 2.06, 0.08, 1.06, WL),
        b(-0.5, 0.12, 0.5, 0.9, 0.7, 0.02, WL),
        b(0.5, 0.12, 0.5, 0.9, 0.7, 0.02, WL),
        sp(-0.5, 0.5, 0.52, 0.05, GD),
        sp(0.5, 0.5, 0.52, 0.05, GD),
        cy(0.65, 0.98, 0, 0.1, 0.18, '#FFF6E8'),
      ];

    case 'bear':
      return [
        sp(0, 0.32, 0, 0.3, '#E8B8A2'),
        sp(-0.25, 0.1, 0.2, 0.12, '#E8B8A2'),
        sp(0.25, 0.1, 0.2, 0.12, '#E8B8A2'),
        sp(0, 0.85, 0, 0.26, '#F2C9B5'),
        sp(-0.2, 1.07, 0, 0.1, '#F2C9B5'),
        sp(0.2, 1.07, 0, 0.1, '#F2C9B5'),
        sp(0, 0.8, 0.2, 0.11, '#FFF4EC'),
        sp(-0.1, 0.92, 0.22, 0.035, DK),
        sp(0.1, 0.92, 0.22, 0.035, DK),
        sp(0, 0.82, 0.3, 0.04, DK),
        b(0, 0.52, 0.1, 0.3, 0.08, 0.1, ROSE),
      ];

    case 'floorlamp':
      return [
        cy(0, 0, 0, 0.2, 0.06, WD),
        cy(0, 0, 0, 0.03, 1.8, WD),
        cy(0, 1.75, 0, 0.28, 0.5, shadeCol, shadeEmis),
        sp(0, 1.88, 0, 0.14, '#FFFCE6', bulbEmis),
      ];

    case 'bean':
      return [sp(0, 0.42, 0, 0.5, '#F2A6BD'), sp(0, 0.7, 0, 0.3, '#F2A6BD')];

    case 'radio':
      return [
        // Main body — creamy rounded box
        b(0, 0.28, 0, 1.0, 0.56, 0.52, '#F5E8D4'),
        // Speaker grille — dark mesh front
        b(0, 0.28, 0.27, 0.52, 0.42, 0.04, '#7B5C47'),
        // Speaker cloth detail strips
        b(-0.17, 0.3, 0.3, 0.02, 0.32, 0.01, '#9E7A5F'),
        b(0, 0.3, 0.3, 0.02, 0.32, 0.01, '#9E7A5F'),
        b(0.17, 0.3, 0.3, 0.02, 0.32, 0.01, '#9E7A5F'),
        // Dial tuner window — sky blue display
        b(0.3, 0.38, 0.27, 0.28, 0.14, 0.04, '#B2D8F0', 0.3),
        // Left dial knob
        cy(-0.3, 0.2, 0.28, 0.08, 0.06, '#C0906A'),
        // Right dial knob
        cy(0.3, 0.2, 0.28, 0.08, 0.06, '#C0906A'),
        // Top antenna — thin cylinder, slightly tilted (use vertical for simplicity)
        cy(0.3, 0.56, 0, 0.015, 0.7, '#7B5C47'),
        // Little feet
        b(-0.33, 0.04, 0.1, 0.1, 0.06, 0.1, '#C0906A'),
        b(0.33, 0.04, 0.1, 0.1, 0.06, 0.1, '#C0906A'),
      ];

    // --- Wall items (anchor base at y = 0, front +Z) ---
    case 'window':
      return [
        b(0, 0, 0.05, 2, 2.25, 0.1, '#FFFAFC'),
        b(0, 0.12, 0.1, 1.76, 2.01, 0.03, skyCol, skyEmis),
        ...(period === 'night'
          ? [
              sp(-0.42, 1.56, 0.125, 0.15, '#FFF3BA', 0.95),
              sp(0.36, 1.74, 0.125, 0.05, '#FFF9DC', 0.95),
              sp(0.16, 1.4, 0.125, 0.04, '#FFF9DC', 0.85),
            ]
          : period === 'golden'
            ? [sp(0.35, 0.65, 0.125, 0.22, '#FFE08E', 0.95)]
            : [sp(0.4, 1.65, 0.125, 0.18, '#FFF4B0', 0.85)]),
        b(0, 1.1, 0.12, 1.76, 0.07, 0.03, '#FFFAFC'),
        b(0, 0.12, 0.12, 0.07, 2.01, 0.03, '#FFFAFC'),
        b(-0.88, -0.05, 0.14, 0.28, 2.4, 0.05, CR),
        b(0.88, -0.05, 0.14, 0.28, 2.4, 0.05, CR),
      ];

    case 'wall_clock':
      return [
        cy(-0.45, 0.45, 0.06, 0.34, 0.08, CR),
        b(-0.45, 0.45, 0.1, 0.05, 0.22, 0.03, DK),
        b(-0.37, 0.45, 0.1, 0.16, 0.04, 0.03, ROSE),
        cy(0.45, 0.45, 0.06, 0.34, 0.08, '#FBEAF0'),
        b(0.45, 0.45, 0.1, 0.05, 0.22, 0.03, DK),
        b(0.53, 0.45, 0.1, 0.16, 0.04, 0.03, '#7B8D58'),
      ];

    case 'wall_shelf':
      return [
        b(0, 0, 0.22, 2, 0.1, 0.44, WL),
        cy(-0.6, 0.1, 0.22, 0.12, 0.22, '#DF98A6'),
        sp(-0.6, 0.5, 0.22, 0.2, '#8DB075'),
        b(0.15, 0.1, 0.2, 0.15, 0.5, 0.25, '#98B486'),
        b(0.35, 0.1, 0.2, 0.15, 0.6, 0.25, '#E38FA8'),
        // Time capsule jar!
        cy(0.75, 0.1, 0.22, 0.13, 0.32, '#CFE6F2'),
        cy(0.75, 0.42, 0.22, 0.1, 0.06, WL),
      ];

    case 'corkboard':
      return [
        b(0, 0, 0.04, 1.9, 1.3, 0.08, WL),
        b(0, 0.08, 0.09, 1.72, 1.12, 0.02, '#D7A876'),
        b(-0.48, 0.62, 0.11, 0.42, 0.38, 0.02, CR),
        b(0.1, 0.55, 0.11, 0.42, 0.38, 0.02, BLUSH),
        b(-0.18, 0.18, 0.11, 0.48, 0.32, 0.02, '#D6E4C8'),
      ];

    case 'frameA':
      return [
        b(0, 0, 0.04, 0.95, 1.3, 0.08, '#FFF8FA'),
        b(0, 0.1, 0.09, 0.75, 1.1, 0.02, '#F7E7EE'),
        b(0, 0.1, 0.1, 0.75, 0.5, 0.02, '#9DB27A'),
        sp(-0.1, 0.85, 0.11, 0.12, GD),
      ];
  }
}

export function buildFurniture3DModel(
  type: ObjectType,
  style: RoomStyleConfig = DEFAULT_ROOM_STYLE,
  period: Exclude<LightingMode, 'auto'> = 'day',
  lightsOn = true
): THREE.Group {
  const g = new THREE.Group();
  const parts = getParts(type, style, period, lightsOn);

  for (const [k, x, y, z, a, h, d, c, emis] of parts) {
    const mat = new THREE.MeshLambertMaterial({ color: c });
    if (emis && emis > 0) {
      mat.emissive.set(c);
      mat.emissiveIntensity = emis;
    }
    let m: THREE.Mesh;
    if (k === 'b') {
      m = new THREE.Mesh(new THREE.BoxGeometry(a, h, d), mat);
      m.position.set(x, y + h / 2, z);
    } else if (k === 'c') {
      m = new THREE.Mesh(new THREE.CylinderGeometry(a, a, h, 18), mat);
      m.position.set(x, y + h / 2, z);
    } else {
      m = new THREE.Mesh(new THREE.SphereGeometry(a, 16, 12), mat);
      m.position.set(x, y, z);
    }
    const selfLit = Boolean(emis && emis > 0);
    m.castShadow = !selfLit;
    m.receiveShadow = !selfLit;
    g.add(m);
  }
  return g;
}

const thumb3DCache = new Map<ObjectType, string>();

/**
 * Renders crisp 3D thumbnails offscreen via Three.js for the furniture shelf!
 */
export function getAll3DThumbnails(types: ObjectType[]): Partial<Record<ObjectType, string>> {
  const result: Partial<Record<ObjectType, string>> = {};
  const missing = types.filter((t) => !thumb3DCache.has(t));

  if (missing.length > 0 && typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas');
      c.width = 140;
      c.height = 140;
      const r = new THREE.WebGLRenderer({
        canvas: c,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      const s = new THREE.Scene();
      const k = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      s.add(new THREE.HemisphereLight(0xffffff, 0xb896a4, 0.95));
      const l = new THREE.DirectionalLight(0xffffff, 0.72);
      l.position.set(3, 6, 4);
      s.add(l);

      for (const id of missing) {
        const m = buildFurniture3DModel(id, DEFAULT_ROOM_STYLE, 'day');
        s.add(m);
        const bb = new THREE.Box3().setFromObject(m);
        const ct = bb.getCenter(new THREE.Vector3());
        const sz = bb.getSize(new THREE.Vector3()).length() || 2;
        k.position.copy(ct).add(new THREE.Vector3(0.75, 0.62, 1.05).normalize().multiplyScalar(sz * 1.9));
        k.lookAt(ct);
        r.render(s, k);
        thumb3DCache.set(id, c.toDataURL());
        s.remove(m);
      }
      r.dispose();
    } catch {
      // Headless / WebGL-unavailable environment fallback
    }
  }

  for (const t of types) {
    const val = thumb3DCache.get(t);
    if (val) result[t] = val;
  }
  return result;
}

export function getObjectHalfExtents(
  type: ObjectType,
  rotationDeg: number
): { hx: number; hz: number } {
  const meta = OBJECT_CATALOG[type];
  const deg = rotationDeg === 1 ? 90 : rotationDeg;
  const a = (deg * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  return {
    hx: (c * meta.width + s * meta.depth) / 2,
    hz: (s * meta.width + c * meta.depth) / 2,
  };
}
