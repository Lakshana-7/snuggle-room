import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GRID_SIZE, OBJECT_CATALOG, WALL_HEIGHT_3D } from '../data/catalog';
import { DEFAULT_ROOM_STYLE, shadeHex } from '../data/roomThemes';
import {
  WALL_META,
  buildFurniture3DModel,
  getObjectHalfExtents,
} from '../engine/furniture3D';
import type { LightingMode, ObjectType, RoomObject, RoomStyleConfig } from '../types/room';

const LOW_WALL_H = 0.85;
type WallSide = 'N' | 'S' | 'W' | 'E';

const SIDE_TO_ROT: Record<WallSide, number> = { N: 0, W: 1, S: 2, E: 3 };
const ROT_TO_SIDE = (rot: number): WallSide => {
  const r = ((Math.round(rot) % 4) + 4) % 4;
  return r === 1 ? 'W' : r === 2 ? 'S' : r === 3 ? 'E' : 'N';
};

const cl = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const snapHalf = (v: number) => Math.round(v * 2) / 2;

function normalizeDeg(rot: number): number {
  return rot === 1 ? 90 : ((rot % 360) + 360) % 360;
}

function canPlaceFloor3D(
  objects: RoomObject[],
  type: ObjectType,
  cx: number,
  cy: number,
  rotDeg: number,
  ignoreId?: string
): boolean {
  const meta = OBJECT_CATALOG[type];
  const { hx, hz } = getObjectHalfExtents(type, rotDeg);
  const eps = 1e-5;
  if (cx - hx < -eps || cx + hx > GRID_SIZE + eps || cy - hz < -eps || cy + hz > GRID_SIZE + eps) {
    return false;
  }
  if (meta.isFlatFloor) return true;

  for (const o of objects) {
    if (o.id === ignoreId) continue;
    const oMeta = OBJECT_CATALOG[o.type];
    if (oMeta.kind === 'wall' || oMeta.isFlatFloor) continue;
    const oDeg = normalizeDeg(o.rotation);
    const oExt = getObjectHalfExtents(o.type, oDeg);
    const ocx = o.x + oExt.hx;
    const ocy = o.y + oExt.hz;
    if (Math.abs(ocx - cx) < oExt.hx + hx - eps && Math.abs(ocy - cy) < oExt.hz + hz - eps) {
      return false;
    }
  }
  return true;
}

function canPlaceWall3D(
  objects: RoomObject[],
  type: ObjectType,
  posStart: number,
  elevZ: number,
  side: WallSide,
  ignoreId?: string
): boolean {
  const meta = OBJECT_CATALOG[type];
  const wMeta = WALL_META[type] ?? { defaultZ: 1.5, height: 1.2 };
  const eps = 1e-5;
  if (posStart < -eps || posStart + meta.width > GRID_SIZE + eps) return false;
  if (elevZ < -eps || elevZ + wMeta.height > WALL_HEIGHT_3D + eps) return false;

  const targetRot = SIDE_TO_ROT[side];
  for (const o of objects) {
    if (o.id === ignoreId) continue;
    const oMeta = OBJECT_CATALOG[o.type];
    if (oMeta.kind !== 'wall') continue;
    if (((Math.round(o.rotation) % 4) + 4) % 4 !== targetRot) continue;

    const owMeta = WALL_META[o.type] ?? { defaultZ: 1.5, height: 1.2 };
    const oZ = o.y > 0 ? o.y : owMeta.defaultZ;
    const overlapX = posStart < o.x + oMeta.width - eps && o.x < posStart + meta.width - eps;
    const overlapZ = elevZ < oZ + owMeta.height - eps && oZ < elevZ + wMeta.height - eps;
    if (overlapX && overlapZ) return false;
  }
  return true;
}

interface Room3DCanvasProps {
  objects: RoomObject[];
  decorateMode: boolean;
  lightingPeriod: Exclude<LightingMode, 'auto'>;
  lightsOn?: boolean;
  style?: RoomStyleConfig | null;
  selectedObjectId: string | null;
  pendingPlaceType: ObjectType | null;
  catPurrUntil?: number;
  interactive?: boolean;
  autoSpin?: boolean;
  onSelectObject: (id: string | null) => void;
  onMoveObject: (id: string, x: number, y: number, rotation: number) => void;
  onPlacePending: (type: ObjectType, x: number, y: number, rotation: number) => void;
  onInspectObject: (obj: RoomObject) => void;
}

interface WallEntry {
  side: WallSide;
  piv: THREE.Group;
  body: THREE.Mesh;
  ig: THREE.Group;
}

export const Room3DCanvas: React.FC<Room3DCanvasProps> = ({
  objects,
  decorateMode,
  lightingPeriod,
  lightsOn = true,
  style,
  selectedObjectId,
  pendingPlaceType,
  catPurrUntil = 0,
  interactive = true,
  autoSpin = false,
  onSelectObject,
  onMoveObject,
  onPlacePending,
  onInspectObject,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);

  const [wallsCutaway, setWallsCutaway] = useState(true);
  const [spinning, setSpinning] = useState(autoSpin);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);

  // Latest props synced to refs so Three.js render loop & pointer handlers never go stale
  const propsRef = useRef({
    objects,
    decorateMode,
    lightingPeriod,
    lightsOn,
    style: style ?? DEFAULT_ROOM_STYLE,
    selectedObjectId,
    pendingPlaceType,
    catPurrUntil,
    interactive,
    wallsCutaway,
    spinning,
    onSelectObject,
    onMoveObject,
    onPlacePending,
    onInspectObject,
  });
  propsRef.current = {
    objects,
    decorateMode,
    lightingPeriod,
    lightsOn,
    style: style ?? DEFAULT_ROOM_STYLE,
    selectedObjectId,
    pendingPlaceType,
    catPurrUntil,
    interactive,
    wallsCutaway,
    spinning,
    onSelectObject,
    onMoveObject,
    onPlacePending,
    onInspectObject,
  };

  // Three.js mutable refs
  const threeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    cam: THREE.PerspectiveCamera;
    world: THREE.Group;
    amb: THREE.AmbientLight;
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    roomGlow: THREE.PointLight;
    els: Record<string, THREE.Group>;
    walls: WallEntry[];
    th: number;
    thT: number;
    el: number;
    zoom: number;
    ctr: THREE.Vector3;
    baseDist: number;
    rebuildScene: () => void;
  } | null>(null);

  // Initialize Three.js once
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(35, 4 / 3, 0.1, 200);
    const world = new THREE.Group();
    scene.add(world);

    const amb = new THREE.AmbientLight(0xfff6fa, 0.5);
    scene.add(amb);

    const hemi = new THREE.HemisphereLight(0xfff8fb, 0xd4b4c0, 1.2);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -14,
      right: 14,
      top: 14,
      bottom: -14,
      near: 1,
      far: 50,
    });
    sun.shadow.bias = -0.0005;
    scene.add(sun, sun.target);

    const fill = new THREE.DirectionalLight(0xfff1f6, 0.5);
    scene.add(fill, fill.target);

    const ctr = new THREE.Vector3(GRID_SIZE / 2, 1.15, GRID_SIZE / 2);
    sun.position.copy(ctr).add(new THREE.Vector3(8, 15, 10));
    sun.target.position.copy(ctr);
    fill.position.copy(ctr).add(new THREE.Vector3(-9, 9, -8));
    fill.target.position.copy(ctr);

    const roomGlow = new THREE.PointLight(0xfff5e4, 1.8, 28, 0.75);
    roomGlow.position.set(GRID_SIZE / 2, 4.6, GRID_SIZE / 2);
    scene.add(roomGlow);

    const state = {
      renderer,
      scene,
      cam,
      world,
      amb,
      hemi,
      sun,
      fill,
      roomGlow,
      els: {} as Record<string, THREE.Group>,
      walls: [] as WallEntry[],
      th: Math.PI / 4,
      thT: Math.PI / 4,
      el: 0.6,
      zoom: 0.84, // slightly zoomed in!
      ctr,
      baseDist: GRID_SIZE * 1.35 + 5.5,
      rebuildScene: () => {},
    };

    const rebuildScene = () => {
      const {
        objects: objs,
        style: st,
        lightingPeriod: period,
        lightsOn: lit,
        selectedObjectId: selId,
        decorateMode: dec,
      } = propsRef.current;

      while (world.children.length) world.remove(world.children[0]);
      state.els = {};
      state.walls = [];

      // Lighting tint + brightness across room & surroundings
      if (period === 'night') {
        sun.position.copy(ctr).add(new THREE.Vector3(-9, 14, -7));
        sun.color.setHex(0xb8c8ff);
        sun.intensity = lit ? 0.75 : 0.48;
        hemi.color.setHex(0xc7d2ff);
        hemi.groundColor.setHex(lit ? 0x765a73 : 0x45354a);
        hemi.intensity = lit ? 1.06 : 0.54;
        amb.color.setHex(0xdfd0f5);
        amb.intensity = lit ? 0.56 : 0.24;
        fill.color.setHex(0xffe0b8);
        fill.intensity = lit ? 0.54 : 0.2;
        roomGlow.color.setHex(0xffdfa6);
        roomGlow.intensity = lit ? 3.5 : 0;
      } else if (period === 'golden') {
        sun.position.copy(ctr).add(new THREE.Vector3(12, 9.5, 8));
        sun.color.setHex(0xffbe76);
        sun.intensity = lit ? 1.28 : 0.86;
        hemi.color.setHex(0xffe6c7);
        hemi.groundColor.setHex(0xc88f84);
        hemi.intensity = lit ? 1.18 : 0.8;
        amb.color.setHex(0xffe4c4);
        amb.intensity = lit ? 0.52 : 0.3;
        fill.color.setHex(0xffd2ad);
        fill.intensity = lit ? 0.58 : 0.3;
        roomGlow.color.setHex(0xffd28c);
        roomGlow.intensity = lit ? 2.45 : 0;
      } else {
        sun.position.copy(ctr).add(new THREE.Vector3(8, 16, 10));
        sun.color.setHex(0xffffff);
        sun.intensity = lit ? 1.2 : 0.88;
        hemi.color.setHex(0xfff9fc);
        hemi.groundColor.setHex(0xd8bbc6);
        hemi.intensity = lit ? 1.24 : 0.92;
        amb.color.setHex(0xfff6fa);
        amb.intensity = lit ? 0.56 : 0.34;
        fill.color.setHex(0xfff0f6);
        fill.intensity = lit ? 0.56 : 0.34;
        roomGlow.color.setHex(0xfff6e8);
        roomGlow.intensity = lit ? 1.9 : 0;
      }

      // Surrounding 3D courtyard halo + clouds / stars outside the room
      const deckCol =
        period === 'night'
          ? lit
            ? '#38385C'
            : '#22243F'
          : period === 'golden'
            ? lit
              ? '#FAD0BA'
              : '#DFAC9B'
            : lit
              ? '#F7DCE6'
              : '#E5CAD5';
      const deckAuraCol =
        period === 'night'
          ? lit
            ? '#64547A'
            : '#2C3052'
          : period === 'golden'
            ? lit
              ? '#FFE5BF'
              : '#F0BA9E'
            : lit
              ? '#FFF5F9'
              : '#F1DCE4';
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(8.8, 9.4, 0.14, 48),
        new THREE.MeshLambertMaterial({ color: deckCol })
      );
      deck.position.set(GRID_SIZE / 2, -0.37, GRID_SIZE / 2);
      deck.receiveShadow = true;
      world.add(deck);

      const aura = new THREE.Mesh(
        new THREE.CircleGeometry(7.2, 48),
        new THREE.MeshBasicMaterial({
          color: deckAuraCol,
          transparent: true,
          opacity: lit ? 0.52 : 0.28,
        })
      );
      aura.rotation.x = -Math.PI / 2;
      aura.position.set(GRID_SIZE / 2, -0.295, GRID_SIZE / 2);
      world.add(aura);

      if (period === 'night') {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 18, 14),
          new THREE.MeshBasicMaterial({ color: '#FFF3BA' })
        );
        moon.position.set(-2.6, 5.2, -2.4);
        world.add(moon);
        const starPts: [number, number, number, number][] = [
          [-3.2, 4.3, 1.8, 0.08],
          [-2.1, 4.9, 6.4, 0.07],
          [2.2, 5.1, -2.8, 0.09],
          [7.4, 4.8, -2.5, 0.07],
          [10.6, 4.4, 2.2, 0.08],
          [9.9, 4.7, 7.6, 0.07],
          [2.8, 4.5, 10.6, 0.08],
        ];
        for (const [sx, sy, sz, sr] of starPts) {
          const star = new THREE.Mesh(
            new THREE.SphereGeometry(sr, 10, 8),
            new THREE.MeshBasicMaterial({ color: '#FFF7D6' })
          );
          star.position.set(sx, sy, sz);
          world.add(star);
        }
      } else {
        const orbCol = period === 'golden' ? '#FFCE73' : '#FFF3A8';
        const sunOrb = new THREE.Mesh(
          new THREE.SphereGeometry(0.58, 18, 14),
          new THREE.MeshBasicMaterial({ color: orbCol })
        );
        sunOrb.position.set(10.8, period === 'golden' ? 4.0 : 5.3, -2.2);
        world.add(sunOrb);

        const cloudCol = period === 'golden' ? '#FFE2CC' : '#FFF9FC';
        const cloudClusters: [number, number, number, number][] = [
          [-2.3, 4.2, 1.2, 0.5],
          [-1.7, 4.35, 1.4, 0.4],
          [10.2, 4.5, 5.8, 0.52],
          [10.6, 4.35, 6.3, 0.38],
        ];
        for (const [cx, cy, cz, cr] of cloudClusters) {
          const puff = new THREE.Mesh(
            new THREE.SphereGeometry(cr, 14, 10),
            new THREE.MeshBasicMaterial({ color: cloudCol, transparent: true, opacity: 0.92 })
          );
          puff.position.set(cx, cy, cz);
          world.add(puff);
        }
      }

      const floorLight = shadeHex(st.floorColor, 0.12);
      const floorMid = st.floorColor;
      const floorDark = shadeHex(st.floorColor, -0.09);
      const floorEdge = shadeHex(st.floorColor, -0.34);

      // Floor tiles
      for (let gz = 0; gz < GRID_SIZE; gz++) {
        for (let gx = 0; gx < GRID_SIZE; gx++) {
          let tileCol = floorMid;
          if (st.floorPattern === 'checker-tile') {
            tileCol = (gx + gz) % 2 === 0 ? '#FFF7F9' : floorMid;
          } else if (st.floorPattern === 'tatami') {
            tileCol = (Math.floor(gx / 2) + gz) % 2 === 0 ? floorLight : floorMid;
          } else {
            tileCol = (gx + gz) % 3 === 0 ? floorLight : gz % 2 === 0 ? floorMid : floorDark;
          }
          const tile = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshLambertMaterial({ color: tileCol })
          );
          tile.rotation.x = -Math.PI / 2;
          tile.position.set(gx + 0.5, 0, gz + 0.5);
          tile.receiveShadow = true;
          world.add(tile);
        }
      }

      // Floor slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(GRID_SIZE, 0.3, GRID_SIZE),
        new THREE.MeshLambertMaterial({ color: floorEdge })
      );
      slab.position.set(GRID_SIZE / 2, -0.151, GRID_SIZE / 2);
      slab.receiveShadow = true;
      world.add(slab);

      // 4 cutaway walls (N: z=0, S: z=8, W: x=0, E: x=8)
      const wallColNS = shadeHex(st.wallColor, -0.06);
      const wallColWE = st.wallColor;

      (['N', 'S', 'W', 'E'] as WallSide[]).forEach((side) => {
        const piv = new THREE.Group();
        const bodyMat = new THREE.MeshLambertMaterial({
          color: side === 'N' || side === 'S' ? wallColNS : wallColWE,
        });
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(GRID_SIZE, WALL_HEIGHT_3D, 0.14).translate(
            0,
            WALL_HEIGHT_3D / 2,
            -0.07
          ),
          bodyMat
        );
        body.castShadow = true;
        body.receiveShadow = true;
        piv.add(body);

        // Cream baseboard + optional wainscot dado trim attached to wall body
        const baseTrim = new THREE.Mesh(
          new THREE.BoxGeometry(GRID_SIZE, 0.28, 0.03),
          new THREE.MeshLambertMaterial({ color: '#FFF8FA' })
        );
        baseTrim.position.set(0, 0.14, 0.015);
        body.add(baseTrim);

        if (st.wallPattern === 'wainscot') {
          const wains = new THREE.Mesh(
            new THREE.BoxGeometry(GRID_SIZE, 1.15, 0.02),
            new THREE.MeshLambertMaterial({ color: '#FDF1F5' })
          );
          wains.position.set(0, 0.58, 0.01);
          body.add(wains);
        }

        const ig = new THREE.Group();
        piv.add(ig);

        piv.position.set(
          side === 'N' || side === 'S' ? GRID_SIZE / 2 : side === 'W' ? 0 : GRID_SIZE,
          0,
          side === 'W' || side === 'E' ? GRID_SIZE / 2 : side === 'N' ? 0 : GRID_SIZE
        );
        piv.rotation.y = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 }[side];

        // Mount wall items on this wall
        for (const item of objs) {
          const meta = OBJECT_CATALOG[item.type];
          if (meta.kind !== 'wall') continue;
          if (ROT_TO_SIDE(item.rotation) !== side) continue;

          const wMeta = WALL_META[item.type] ?? { defaultZ: 1.5, height: 1.2 };
          const m = buildFurniture3DModel(item.type, st, period, lit);
          m.userData.objectId = item.id;
          const centerOffset = item.x + meta.width / 2;
          const localX =
            side === 'S' || side === 'W' ? GRID_SIZE / 2 - centerOffset : centerOffset - GRID_SIZE / 2;
          const elevZ = item.y > 0 ? item.y : wMeta.defaultZ;
          m.position.set(localX, elevZ, 0);
          ig.add(m);
          state.els[item.id] = m;
        }

        world.add(piv);
        state.walls.push({ side, piv, body, ig });
      });

      // Floor items
      for (const item of objs) {
        const meta = OBJECT_CATALOG[item.type];
        if (meta.kind === 'wall') continue;

        const deg = normalizeDeg(item.rotation);
        const { hx, hz } = getObjectHalfExtents(item.type, deg);
        const m = buildFurniture3DModel(item.type, st, period, lit);
        if (lit && (item.type === 'floorlamp' || item.type === 'night')) {
          const lampLight = new THREE.PointLight(
            period === 'night' ? 0xffe096 : period === 'golden' ? 0xffd79b : 0xfff3d4,
            period === 'night' ? 1.8 : 1.15,
            11,
            0.85
          );
          lampLight.position.set(0, item.type === 'floorlamp' ? 1.9 : 1.0, 0);
          m.add(lampLight);
        }
        m.userData.objectId = item.id;
        m.position.set(item.x + hx, 0, item.y + hz);
        m.rotation.y = (deg * Math.PI) / 180;
        world.add(m);
        state.els[item.id] = m;
      }

      // Highlight selected piece in decorate mode
      if (dec && selId && state.els[selId]) {
        state.els[selId].traverse((o) => {
          if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshLambertMaterial) {
            o.material.emissive.setHex(0x4a2433);
          }
        });
      }
    };

    state.rebuildScene = rebuildScene;
    threeRef.current = state;
    rebuildScene();

    const resize = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    resize();

    let rafId = 0;
    const isVisible = (o: THREE.Object3D | null): boolean => {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };

    // Expose visibility check on state for pointer raycasting
    (state as unknown as { isVisible: (o: THREE.Object3D | null) => boolean }).isVisible = isVisible;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (propsRef.current.spinning && !dragRef.current && !orbRef.current) {
        state.thT += 0.0045;
      }
      state.th += (state.thT - state.th) * 0.18;

      const d = state.baseDist * state.zoom;
      cam.position.set(
        state.ctr.x + d * Math.cos(state.el) * Math.sin(state.th),
        state.ctr.y + d * Math.sin(state.el),
        state.ctr.z + d * Math.cos(state.el) * Math.cos(state.th)
      );
      cam.lookAt(state.ctr);

      if (dialRef.current) {
        dialRef.current.style.transform = `rotate(${state.th}rad)`;
        dialRef.current.querySelectorAll('span').forEach((sp) => {
          (sp as HTMLElement).style.transform = `rotate(${-state.th}rad)`;
        });
      }

      // Smart cutaway walls: walls facing camera drop low
      const P = cam.position;
      for (const w of state.walls) {
        const outside =
          w.side === 'N'
            ? P.z < 0
            : w.side === 'S'
              ? P.z > GRID_SIZE
              : w.side === 'W'
                ? P.x < 0
                : P.x > GRID_SIZE;
        const low = propsRef.current.wallsCutaway ? outside : false;
        w.body.scale.y = low ? LOW_WALL_H / WALL_HEIGHT_3D : 1;
        w.ig.visible = !low && !outside;
      }

      // Subtle idle cat purr hop when petted
      const nowMs = Date.now();
      for (const obj of propsRef.current.objects) {
        if (obj.type === 'cat' && state.els[obj.id]) {
          state.els[obj.id].position.y =
            nowMs < propsRef.current.catPurrUntil
              ? Math.abs(Math.sin(nowMs * 0.012)) * 0.22
              : 0;
        }
      }

      renderer.render(scene, cam);
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
      threeRef.current = null;
    };
  }, []);

  // Rebuild 3D scene when room objects, style, lighting, or selection change
  useEffect(() => {
    threeRef.current?.rebuildScene();
  }, [objects, style, lightingPeriod, lightsOn, selectedObjectId, decorateMode]);

  // Pointer interaction refs (orbit vs drag)
  const orbRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const dragRef = useRef<{
    objectId: string;
    type: ObjectType;
    isWall: boolean;
    dx: number;
    dz: number;
    curX: number;
    curY: number;
    curRot: number;
    moved: boolean;
  } | null>(null);

  const rayRef = useRef(new THREE.Raycaster());
  const floorPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));

  function getNdc(clientX: number, clientY: number): THREE.Vector2 {
    const cv = canvasRef.current!;
    const r = cv.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1
    );
  }

  function intersectFloor(ndc: THREE.Vector2): THREE.Vector3 | null {
    const st = threeRef.current;
    if (!st) return null;
    rayRef.current.setFromCamera(ndc, st.cam);
    const v = new THREE.Vector3();
    return rayRef.current.ray.intersectPlane(floorPlaneRef.current, v) ? v : null;
  }

  function hitTestPiece(ndc: THREE.Vector2): RoomObject | null {
    const st = threeRef.current;
    if (!st) return null;
    rayRef.current.setFromCamera(ndc, st.cam);
    const isVis = (o: THREE.Object3D | null): boolean => {
      for (let p = o; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    const hit = rayRef.current
      .intersectObjects(Object.values(st.els), true)
      .find((h) => isVis(h.object));
    if (!hit) return null;
    let cur: THREE.Object3D | null = hit.object;
    while (cur && !cur.userData.objectId) cur = cur.parent;
    const id = cur?.userData?.objectId as string | undefined;
    return id ? propsRef.current.objects.find((o) => o.id === id) ?? null : null;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    const st = threeRef.current;
    if (!st) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const ndc = getNdc(e.clientX, e.clientY);

    // Pending placement from furniture tray
    if (decorateMode && pendingPlaceType) {
      const meta = OBJECT_CATALOG[pendingPlaceType];
      if (meta.kind === 'wall') {
        rayRef.current.setFromCamera(ndc, st.cam);
        for (const hit of rayRef.current.intersectObjects(st.walls.map((w) => w.body))) {
          const w = st.walls.find((x) => x.body === hit.object);
          if (!w || w.body.scale.y < 1) continue;
          const local = w.piv.worldToLocal(hit.point.clone());
          const wMeta = WALL_META[pendingPlaceType] ?? { defaultZ: 1.5, height: 1.2 };
          const centerAlong = w.side === 'S' || w.side === 'W' ? GRID_SIZE / 2 - local.x : local.x + GRID_SIZE / 2;
          const posStart = cl(snapHalf(centerAlong - meta.width / 2), 0, GRID_SIZE - meta.width);
          if (canPlaceWall3D(objects, pendingPlaceType, posStart, wMeta.defaultZ, w.side)) {
            onPlacePending(pendingPlaceType, posStart, wMeta.defaultZ, SIDE_TO_ROT[w.side]);
            return;
          }
        }
      } else {
        const pt = intersectFloor(ndc);
        if (pt) {
          const { hx, hz } = getObjectHalfExtents(pendingPlaceType, 0);
          const cx = cl(snapHalf(pt.x), hx, GRID_SIZE - hx);
          const cy = cl(snapHalf(pt.z), hz, GRID_SIZE - hz);
          if (canPlaceFloor3D(objects, pendingPlaceType, cx, cy, 0)) {
            onPlacePending(pendingPlaceType, cx - hx, cy - hz, 0);
            return;
          }
        }
      }
      return;
    }

    const hitObj = hitTestPiece(ndc);

    // Explore mode: orbit on empty space or click piece after mouseup
    if (!decorateMode) {
      if (hitObj) {
        dragRef.current = {
          objectId: hitObj.id,
          type: hitObj.type,
          isWall: OBJECT_CATALOG[hitObj.type].kind === 'wall',
          dx: 0,
          dz: 0,
          curX: hitObj.x,
          curY: hitObj.y,
          curRot: hitObj.rotation,
          moved: false,
        };
      } else {
        orbRef.current = { x: e.clientX, y: e.clientY, moved: false };
      }
      return;
    }

    // Decorate mode: drag piece or orbit empty space
    if (hitObj) {
      onSelectObject(hitObj.id);
      const meta = OBJECT_CATALOG[hitObj.type];
      if (meta.kind === 'wall') {
        dragRef.current = {
          objectId: hitObj.id,
          type: hitObj.type,
          isWall: true,
          dx: 0,
          dz: 0,
          curX: hitObj.x,
          curY: hitObj.y,
          curRot: hitObj.rotation,
          moved: false,
        };
      } else {
        const deg = normalizeDeg(hitObj.rotation);
        const { hx, hz } = getObjectHalfExtents(hitObj.type, deg);
        const pt = intersectFloor(ndc);
        const cx = hitObj.x + hx;
        const cy = hitObj.y + hz;
        dragRef.current = {
          objectId: hitObj.id,
          type: hitObj.type,
          isWall: false,
          dx: pt ? cx - pt.x : 0,
          dz: pt ? cy - pt.z : 0,
          curX: hitObj.x,
          curY: hitObj.y,
          curRot: deg,
          moved: false,
        };
      }
    } else {
      onSelectObject(null);
      orbRef.current = { x: e.clientX, y: e.clientY, moved: false };
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!interactive) return;
    const st = threeRef.current;
    if (!st) return;

    if (orbRef.current) {
      const dx = e.clientX - orbRef.current.x;
      const dy = e.clientY - orbRef.current.y;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) orbRef.current.moved = true;
      st.th -= dx * 0.008;
      st.el = cl(st.el + dy * 0.006, 0.14, 1.42);
      st.thT = st.th;
      orbRef.current.x = e.clientX;
      orbRef.current.y = e.clientY;
      return;
    }

    const drag = dragRef.current;
    if (drag) {
      if (!decorateMode) return; // explore mode doesn't drag furniture
      const ndc = getNdc(e.clientX, e.clientY);
      const meta = OBJECT_CATALOG[drag.type];

      if (drag.isWall) {
        rayRef.current.setFromCamera(ndc, st.cam);
        const wMeta = WALL_META[drag.type] ?? { defaultZ: 1.5, height: 1.2 };
        for (const hit of rayRef.current.intersectObjects(st.walls.map((w) => w.body))) {
          const w = st.walls.find((x) => x.body === hit.object);
          if (!w || w.body.scale.y < 1) continue;
          const local = w.piv.worldToLocal(hit.point.clone());
          if (local.z < -0.25) continue;
          const centerAlong = w.side === 'S' || w.side === 'W' ? GRID_SIZE / 2 - local.x : local.x + GRID_SIZE / 2;
          const posStart = cl(snapHalf(centerAlong - meta.width / 2), 0, GRID_SIZE - meta.width);
          const elevZ = cl(snapHalf(local.y - wMeta.height / 2), 0, WALL_HEIGHT_3D - wMeta.height);
          const rot = SIDE_TO_ROT[w.side];
          if (canPlaceWall3D(objects, drag.type, posStart, elevZ, w.side, drag.objectId)) {
            if (posStart !== drag.curX || elevZ !== drag.curY || rot !== drag.curRot) {
              drag.curX = posStart;
              drag.curY = elevZ;
              drag.curRot = rot;
              drag.moved = true;
              const mesh = st.els[drag.objectId];
              const targetWall = st.walls.find((x) => x.side === w.side);
              if (mesh && targetWall) {
                targetWall.ig.add(mesh);
                const cOff = posStart + meta.width / 2;
                const lx = w.side === 'S' || w.side === 'W' ? GRID_SIZE / 2 - cOff : cOff - GRID_SIZE / 2;
                mesh.position.set(lx, elevZ, 0);
              }
            }
            return;
          }
        }
        return;
      }

      const pt = intersectFloor(ndc);
      if (!pt) return;
      const { hx, hz } = getObjectHalfExtents(drag.type, drag.curRot);
      const cx = cl(snapHalf(pt.x + drag.dx), hx, GRID_SIZE - hx);
      const cy = cl(snapHalf(pt.z + drag.dz), hz, GRID_SIZE - hz);

      const candidates: [number, number][] = [
        [cx, cy],
        [cx, drag.curY + hz],
        [drag.curX + hx, cy],
      ];
      for (const [tx, ty] of candidates) {
        if (canPlaceFloor3D(objects, drag.type, tx, ty, drag.curRot, drag.objectId)) {
          const nextX = tx - hx;
          const nextY = ty - hz;
          if (nextX !== drag.curX || nextY !== drag.curY) {
            drag.curX = nextX;
            drag.curY = nextY;
            drag.moved = true;
            const mesh = st.els[drag.objectId];
            if (mesh) mesh.position.set(tx, 0, ty);
          }
          break;
        }
      }
      return;
    }

    // Hover feedback
    const ndc = getNdc(e.clientX, e.clientY);
    if (decorateMode && pendingPlaceType) {
      setHoverLabel(`tap to place ${OBJECT_CATALOG[pendingPlaceType].label}`);
      return;
    }
    const hit = hitTestPiece(ndc);
    if (hit) {
      const meta = OBJECT_CATALOG[hit.type];
      setHoverLabel(decorateMode ? `drag ${meta.label}` : meta.featureTitle);
    } else {
      setHoverLabel(null);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    orbRef.current = null;
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    if (!decorateMode) {
      const obj = objects.find((o) => o.id === drag.objectId);
      if (obj) onInspectObject(obj);
      return;
    }

    if (drag.moved) {
      onMoveObject(drag.objectId, drag.curX, drag.curY, drag.curRot);
    }
  }

  function handleWheel(e: React.WheelEvent<HTMLCanvasElement>) {
    if (!interactive || !threeRef.current) return;
    threeRef.current.zoom = cl(threeRef.current.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.42, 1.55);
  }

  return (
    <div ref={stageRef} className="stage-3d-wrap">
      <canvas
        ref={canvasRef}
        className={`canvas-3d ${hoverLabel ? 'is-pointer' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => setHoverLabel(null)}
        onWheel={handleWheel}
      />

      {interactive && (
        <>
          {/* Compass */}
          <div className="compass-3d" aria-hidden="true">
            <div ref={dialRef} className="compass-dial">
              <i />
              <span className="n">N</span>
              <span className="e">E</span>
              <span className="s">S</span>
              <span className="w">W</span>
            </div>
          </div>

          {/* Floating Camera Quick Controls */}
          <div className="cam-controls-3d" role="toolbar" aria-label="3D view controls">
            <button
              type="button"
              className="cam-btn"
              onClick={() => {
                if (threeRef.current) threeRef.current.thT -= Math.PI / 2;
              }}
              title="turn left 90°"
            >
              ⟲ 90°
            </button>
            <button
              type="button"
              className="cam-btn"
              onClick={() => {
                if (threeRef.current) threeRef.current.thT += Math.PI / 2;
              }}
              title="turn right 90°"
            >
              ⟳ 90°
            </button>
            <button
              type="button"
              className="cam-btn"
              onClick={() => {
                if (threeRef.current) {
                  threeRef.current.zoom = cl(threeRef.current.zoom * 0.86, 0.42, 1.55);
                }
              }}
              title="zoom in"
            >
              ＋
            </button>
            <button
              type="button"
              className="cam-btn"
              onClick={() => {
                if (threeRef.current) {
                  threeRef.current.zoom = cl(threeRef.current.zoom * 1.15, 0.42, 1.55);
                }
              }}
              title="zoom out"
            >
              －
            </button>
            <button
              type="button"
              className={`cam-btn ${spinning ? 'is-active' : ''}`}
              onClick={() => setSpinning((s) => !s)}
              title="spin 360°"
            >
              spin
            </button>
            <button
              type="button"
              className={`cam-btn ${!wallsCutaway ? 'is-active' : ''}`}
              onClick={() => setWallsCutaway((w) => !w)}
              title="toggle cutaway walls"
            >
              {wallsCutaway ? 'cutaway' : 'full walls'}
            </button>
            <button
              type="button"
              className="cam-btn"
              onClick={() => {
                if (threeRef.current) {
                  threeRef.current.th = threeRef.current.thT = Math.PI / 4;
                  threeRef.current.el = 0.6;
                  threeRef.current.zoom = 0.84;
                }
              }}
              title="reset view"
            >
              reset
            </button>
          </div>
        </>
      )}

      {interactive && hoverLabel && (
        <div className="canvas-hover-pill" aria-live="polite">
          {hoverLabel}
        </div>
      )}
    </div>
  );
};
