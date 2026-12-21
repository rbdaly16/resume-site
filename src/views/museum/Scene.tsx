import { Canvas, useFrame, useThree, type ThreeElements, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { kindInfo } from "../../shared/entryKinds";
import {
  BULLETS_W,
  splitBullets,
  bulletsFontSize,
  drawBlade,
  drawBullets,
  drawCredits,
  drawSkillsStrip,
  STRIP_SIZE,
  drawMiniMap,
  drawPanel,
  PANEL_H,
  drawSign,
  drawTiles,
  drawProjectCard,
  drawExpandBadge,
  drawChart,
  TILE_SIZE,
  type WallChart,
  drawWallMap,
  loadImage,
  loadWorld,
  shrinkImage,
  WALL_MAP_SIZE,
  type MapHit,
} from "./draw";
import { clampToMuseum, nearestExhibit, type ExhibitSpot, type MuseumLayout } from "./layout";
import { followPath, turnToward, type World } from "./world";

/** `near` value when the visitor is standing at the wall map rather than an exhibit. */
export const NEAR_MAP = -2;
/** `world.focus.index` (and the view's `full`) when the foyer's wall map is shown full screen. */
export const MAP_FOCUS = -1;

export type SceneEvents = {
  onNear: (near: number) => void;
  onMapPick: (index: number) => void;
  /** The wall map was clicked somewhere other than a stop: show it full screen. */
  onMapExpand: () => void;
  onExhibitClick: (index: number) => void;
  /** A photo on an exhibit's wall was clicked: show it big. */
  onPhotoClick: (exhibit: number, photo: number) => void;
  /** The "full screen" badge on a display was clicked: show the whole exhibit as a page. */
  onExpand: (exhibit: number) => void;
  /** The visitor walked off while the view was locked full screen on a display. */
  onFocusEnd: () => void;
  onGuideClick: () => void;
  onFloorClick: (p: { x: number; z: number }) => void;
  /** The visitor took over with the keys or joystick. */
  onManual: () => void;
};

export type ExhibitMedia = {
  logo: string | null;
  photos: string[];
  skills: string[];
  /** "What I did": the site-only highlights, then the bullets. */
  bullets: string[];
  /** "One thing I learned", quoted under the bullets. */
  learned?: string;
  /** Small-print credit lines for the plaque beside the display, e.g. "Galway Cathedral — CC BY-SA 3.0 — Wikimedia Commons". */
  plaque: string[];
  /** Project links shown as cards beside the photos; clicking one opens it. */
  projects: { title: string; url: string; note?: string }[];
  projectsLabel: string;
  /** A small chart beside the photos, for stops without photos of their own. */
  chart?: WallChart;
};

// --- Textures --------------------------------------------------------------------------------

/** A texture painted on a canvas once `make` resolves; null until then. */
function useCanvasTexture(make: () => Promise<HTMLCanvasElement | null> | HTMLCanvasElement | null, deps: unknown[], repeat?: [number, number]) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let alive = true;
    let made: THREE.CanvasTexture | null = null;
    Promise.resolve(make()).then((c) => {
      if (!alive || !c) return;
      made = new THREE.CanvasTexture(c);
      made.colorSpace = THREE.SRGBColorSpace;
      made.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      if (repeat) {
        made.wrapS = made.wrapT = THREE.RepeatWrapping;
        made.repeat.set(...repeat);
      }
      setTex(made);
    });
    return () => {
      alive = false;
      made?.dispose();
    };
  }, deps);
  return tex;
}

/** A flat picture on a wall: unlit, so it reads the same under any light. */
function Picture({ tex, w, h, fallback = "#ddd", ...props }: { tex: THREE.Texture | null; w: number; h: number; fallback?: string } & Omit<ThreeElements["mesh"], "children">) {
  return (
    <mesh {...props}>
      <planeGeometry args={[w, h]} />
      {tex ? <meshBasicMaterial key="map" map={tex} toneMapped={false} /> : <meshBasicMaterial key="plain" color={fallback} toneMapped={false} />}
    </mesh>
  );
}

/** Hovering something clickable shows its cursor; elsewhere the scene shows a grab hand (drag to look). */
const setCursor = (c: string) => document.documentElement.style.setProperty("--museum-cursor", c || "grab");

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setCursor("pointer");
  },
  onPointerOut: () => {
    setCursor("");
  },
};

// --- Rooms -----------------------------------------------------------------------------------

const WALL = "#e9e1d2";
const HALL_WALL = "#ddd3c1";

function Box({ size, at, color = WALL }: { size: [number, number, number]; at: [number, number, number]; color?: string }) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.92} />
    </mesh>
  );
}

function Rooms({ layout, events }: { layout: MuseumLayout; events: SceneEvents }) {
  const { foyer, hallX, hallHalf, hallLength: L, foyerHeight: FH, hallHeight: HH } = layout;
  const fw = foyer.x1 - foyer.x0;
  const fd = foyer.z1 - foyer.z0;
  const marble = useCanvasTexture(() => drawTiles("#efe9dd", "#d8cfbd", "checker"), [], [fw / 2, fd / 2]);
  const planks = useCanvasTexture(() => drawTiles("#8a6345", "#7a5539", "planks"), [], [hallHalf / 2, L / 4]);
  const arch = useCanvasTexture(() => drawSign("Education & Career", "← Education on the left  ·  Career on the right →"), []);
  const end = useCanvasTexture(() => drawSign("The story continues…", "Thanks for visiting the Museum of Journeys", 2048, 640), []);
  const welcome = useCanvasTexture(() => drawSign("The Museum of Journeys", "Follow the map, then walk the hall", 2048, 512), []);
  const gap0 = hallX - hallHalf;
  const gap1 = hallX + hallHalf;
  const floorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    events.onFloorClick({ x: e.point.x, z: e.point.z });
  };

  return (
    <group>
      {/* Floors */}
      <mesh rotation-x={-Math.PI / 2} position={[(foyer.x0 + foyer.x1) / 2, 0, (foyer.z0 + foyer.z1) / 2]} onClick={floorClick}>
        <planeGeometry args={[fw, fd]} />
        {marble ? <meshStandardMaterial key="map" map={marble} roughness={0.5} /> : <meshStandardMaterial key="plain" color="#e3dccd" />}
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[hallX, 0.001, -L / 2]} onClick={floorClick}>
        <planeGeometry args={[hallHalf * 2, L]} />
        {planks ? <meshStandardMaterial key="map" map={planks} roughness={0.7} /> : <meshStandardMaterial key="plain" color="#7a5539" />}
      </mesh>
      {/* A runner down the middle of the hall. */}
      <mesh rotation-x={-Math.PI / 2} position={[hallX, 0.004, -L / 2]} onClick={floorClick}>
        <planeGeometry args={[1.6, L - 1]} />
        <meshStandardMaterial color="#7f1d1d" roughness={1} />
      </mesh>

      {/* Foyer walls; the north wall has the doorway into the hall. */}
      <Box size={[fw, FH, 0.3]} at={[0, FH / 2, foyer.z1 + 0.15]} />
      <Box size={[0.3, FH, fd]} at={[foyer.x0 - 0.15, FH / 2, fd / 2]} />
      <Box size={[0.3, FH, fd]} at={[foyer.x1 + 0.15, FH / 2, fd / 2]} />
      <Box size={[gap0 - foyer.x0, FH, 0.3]} at={[(foyer.x0 + gap0) / 2, FH / 2, -0.15]} />
      <Box size={[foyer.x1 - gap1, FH, 0.3]} at={[(gap1 + foyer.x1) / 2, FH / 2, -0.15]} />
      <Box size={[gap1 - gap0, FH - HH, 0.3]} at={[hallX, HH + (FH - HH) / 2, -0.15]} />
      {/* Ceilings */}
      <mesh rotation-x={Math.PI / 2} position={[0, FH, fd / 2]}>
        <planeGeometry args={[fw, fd]} />
        <meshStandardMaterial color="#f6f1e7" />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[hallX, HH, -L / 2]}>
        <planeGeometry args={[hallHalf * 2, L]} />
        <meshStandardMaterial color="#f6f1e7" />
      </mesh>
      {/* Hall walls and the far end. */}
      <Box size={[0.3, HH, L]} at={[gap0 - 0.15, HH / 2, -L / 2]} color={HALL_WALL} />
      <Box size={[0.3, HH, L]} at={[gap1 + 0.15, HH / 2, -L / 2]} color={HALL_WALL} />
      <Box size={[hallHalf * 2, HH, 0.3]} at={[hallX, HH / 2, -L - 0.15]} color={HALL_WALL} />

      {/* Columns either side of the doorway. */}
      {[gap0 - 0.5, gap1 + 0.5].map((x) => (
        <mesh key={x} position={[x, FH / 2, 0.5]}>
          <cylinderGeometry args={[0.38, 0.45, FH, 24]} />
          <meshStandardMaterial color="#f4efe4" roughness={0.6} />
        </mesh>
      ))}

      {/* Ceiling lights down the hall. */}
      {Array.from({ length: Math.floor(L / 4) }, (_, i) => (
        <mesh key={i} rotation-x={Math.PI / 2} position={[hallX, HH - 0.01, -2 - i * 4]}>
          <planeGeometry args={[1.2, 0.5]} />
          <meshBasicMaterial color="#fffaf0" toneMapped={false} />
        </mesh>
      ))}

      <Picture tex={arch} w={6.4} h={1.6} position={[hallX, HH + 1.25, 0.02]} />
      <Picture tex={end} w={5.6} h={1.75} position={[hallX, 2.4, -L + 0.02]} />
      <Picture tex={welcome} w={8} h={2} rotation-y={Math.PI} position={[0, 4.6, foyer.z1 - 0.02]} />
    </group>
  );
}

// --- Wall map --------------------------------------------------------------------------------

function WallMap({ layout, media, title, events }: { layout: MuseumLayout; media: ExhibitMedia[]; title: string; events: SceneEvents }) {
  const hits = useRef<MapHit[]>([]);
  const tex = useCanvasTexture(async () => {
    const [shapes, ...logos] = await Promise.all([loadWorld(), ...media.map((m) => (m.logo ? loadImage(m.logo) : Promise.resolve(null)))]);
    const drawn = drawWallMap(layout.exhibits, logos, shapes, title);
    hits.current = drawn.hits;
    return drawn.canvas;
  }, [layout, media, title]);
  const { x, y, width, height } = layout.map;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!e.uv) return;
    const [W, H] = WALL_MAP_SIZE;
    const px = e.uv.x * W;
    const py = (1 - e.uv.y) * H;
    const hit = hits.current.find((h) => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h);
    if (hit) events.onMapPick(hit.index);
    else events.onMapExpand();
  };
  return (
    <group position={[x, y, 0.02]}>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[width + 0.3, height + 0.3, 0.04]} />
        <meshStandardMaterial color="#b08a3e" metalness={0.5} roughness={0.4} />
      </mesh>
      <Picture tex={tex} w={width} h={height} fallback="#0e1c31" position={[0, 0, 0.02]} onClick={click} {...pointer} />
    </group>
  );
}

// --- Exhibits --------------------------------------------------------------------------------

export const BOARD_W = 6.2;
const BOARD_H = 3.25;
const BOARD_Y = 0.35 + BOARD_H / 2;
/** Right-hand column of the display: "What I did" on top, the photos under it. */
const COL_X0 = -0.6;
const COL_W = 3.6;
/** The wall label (title, org, dates, place) on the left, sized to its canvas. Skills are left to the guide. */
const LABEL_H = (2.2 * PANEL_H) / 1024;
/** Heights in the right column, top to bottom: bullets, the photo row, more bullets and the lesson. */
const TOP_H = 0.88;
const BOTTOM_H = 1.0;
const TILES_Y = 1.99;
const TILES_H = 0.9;

function Photo({ url, x, y, maxW, maxH, onOpen }: { url: string; x: number; y: number; maxW: number; maxH: number; onOpen: () => void }) {
  const [size, setSize] = useState<[number, number]>([maxW, maxH * 0.75]);
  const tex = useCanvasTexture(async () => {
    const img = await loadImage(url);
    if (!img) return null;
    const c = shrinkImage(img, 768);
    const s = Math.min(maxW / c.width, maxH / c.height);
    setSize([c.width * s, c.height * s]);
    return c;
  }, [url, maxW, maxH]);
  const [w, h] = size;
  return (
    <group
      position={[x, y, 0.04]}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setCursor("zoom-in");
      }}
      onPointerOut={() => (setCursor(""))}
    >
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[w + 0.12, h + 0.12, 0.04]} />
        <meshStandardMaterial color="#2a1d12" roughness={0.6} />
      </mesh>
      <Picture tex={tex} w={w} h={h} fallback="#3a3a3a" position={[0, 0, 0.006]} />
    </group>
  );
}

/** A card painted on the wall beside the photos: a project link (click opens it) or a chart. */
function Card({ make, id, x, y, maxW, maxH, url }: { make: () => HTMLCanvasElement; id: string; x: number; y: number; maxW: number; maxH: number; url?: string }) {
  const tex = useCanvasTexture(make, [id]);
  const s = Math.min(maxW / TILE_SIZE[0], maxH / TILE_SIZE[1]);
  const w = TILE_SIZE[0] * s;
  const h = TILE_SIZE[1] * s;
  return (
    <group
      position={[x, y, 0.04]}
      onClick={(e) => {
        if (!url) return;
        e.stopPropagation();
        window.open(url, "_blank", "noopener,noreferrer");
      }}
      onPointerOver={(e) => {
        if (!url) return;
        e.stopPropagation();
        setCursor("pointer");
      }}
      onPointerOut={() => (setCursor(""))}
    >
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[w + 0.08, h + 0.08, 0.04]} />
        <meshStandardMaterial color="#b08a3e" metalness={0.4} roughness={0.5} />
      </mesh>
      <Picture tex={tex} w={w} h={h} fallback="#14213a" position={[0, 0, 0.006]} />
    </group>
  );
}

/** The "full screen" badge in a display's top-right corner. */
function ExpandBadge({ onOpen }: { onOpen: () => void }) {
  const tex = useCanvasTexture(() => drawExpandBadge(), []);
  return (
    <group
      position={[BOARD_W / 2 - 0.4, BOARD_Y + BOARD_H / 2 + 0.17, 0.03]}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setCursor("pointer");
      }}
      onPointerOut={() => (setCursor(""))}
    >
      <Picture tex={tex} w={0.72} h={0.24} fallback="#14213a" position={[0, 0, 0]} />
    </group>
  );
}

/** Small-print photo credits on a little plaque on the wall, just left of the display. */
/** The "Skills gained" strip just below each display's frame. Its centre, in the exhibit's own space. */
export const STRIP_W = BOARD_W;
const STRIP_H = (BOARD_W * STRIP_SIZE[1]) / STRIP_SIZE[0];
export const STRIP_Y = 0.35 - 0.05 - STRIP_H / 2;

function CreditPlaque({ lines }: { lines: string[] }) {
  const tex = useCanvasTexture(() => drawCredits(lines), [lines.join("|")]);
  return (
    <group position={[-BOARD_W / 2 - 0.42, 1.45, 0.02]}>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[0.6, 0.45, 0.02]} />
        <meshStandardMaterial color="#b08a3e" metalness={0.5} roughness={0.4} />
      </mesh>
      <Picture tex={tex} w={0.55} h={0.4} fallback="#e9dcc0" position={[0, 0, 0.002]} />
    </group>
  );
}

function Exhibit({ spot, index, media, events }: { spot: ExhibitSpot; index: number; media: ExhibitMedia; events: SceneEvents }) {
  const accent = kindInfo(spot.entry.kind).color;
  const panel = useCanvasTexture(async () => drawPanel(spot, media.logo ? await loadImage(media.logo) : null), [spot, media]);
  const blade = useCanvasTexture(async () => drawBlade(spot, media.logo ? await loadImage(media.logo) : null), [spot, media]);
  const mini = useCanvasTexture(async () => drawMiniMap(spot, await loadWorld()), [spot]);
  const strip = useCanvasTexture(() => drawSkillsStrip(media.skills), [media.skills.join("|")]);
  // "What I did" is split around the photos: half the bullets above, the rest and the lesson below.
  const textKey = [...media.bullets, media.learned].join("|");
  const split = useMemo(() => splitBullets(media.bullets, media.learned), [textKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const topPx = Math.round((BULLETS_W * TOP_H) / COL_W);
  const bottomPx = Math.round((BULLETS_W * BOTTOM_H) / COL_W);
  const fontSize = useMemo(() => bulletsFontSize(split, topPx, bottomPx), [split, topPx, bottomPx]);
  const bulletsTop = useCanvasTexture(() => drawBullets(split.top, undefined, topPx, fontSize, true), [split, fontSize]);
  const bulletsBottom = useCanvasTexture(() => drawBullets(split.bottom, split.learned, bottomPx, fontSize, false), [split, fontSize]);
  const hasBottom = split.bottom.length > 0 || !!split.learned;
  const photos = media.photos;
  const tiles = photos.length + media.projects.length + (media.chart ? 1 : 0);
  const slotW = COL_W / Math.max(tiles, 1);
  const slotX = (i: number) => COL_X0 + slotW * (i + 0.5);
  // Tighter gaps when the row is full, so each photo stays as big as it can.
  const gap = tiles > 3 ? 0.1 : 0.2;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    events.onExhibitClick(index);
  };
  const dir = spot.side === "left" ? 1 : -1;

  return (
    <group position={[spot.wallX + dir * 0.02, 0, spot.z]} rotation-y={spot.rotY} onClick={click} {...pointer}>
      <mesh position={[0, BOARD_Y, 0]}>
        <planeGeometry args={[BOARD_W, BOARD_H]} />
        <meshStandardMaterial color="#1c2a44" roughness={0.8} />
      </mesh>
      <mesh position={[0, BOARD_Y + BOARD_H / 2 - 0.04, 0.005]}>
        <planeGeometry args={[BOARD_W, 0.08]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {/* Left column: the label, and the map under it. */}
      <Picture tex={panel} w={2.2} h={LABEL_H} position={[-1.9, 3.5 - LABEL_H / 2, 0.02]} fallback="#fbf8f1" />
      <group position={[-1.9, 1.28, 0.03]}>
        <mesh position={[0, 0, -0.01]}>
          <boxGeometry args={[2.3, 1.475, 0.03]} />
          <meshStandardMaterial color="#b08a3e" metalness={0.4} roughness={0.5} />
        </mesh>
        <Picture tex={mini} w={2.2} h={1.375} fallback="#cfe3ef" position={[0, 0, 0.01]} />
      </group>
      {/* Skills gained, on a strip just outside the frame (they also fly up into the progress bar). */}
      {media.skills.length > 0 && (
        <group position={[0, STRIP_Y, 0.02]}>
          <mesh position={[0, 0, -0.01]}>
            <boxGeometry args={[STRIP_W + 0.08, STRIP_H + 0.06, 0.02]} />
            <meshStandardMaterial color="#b08a3e" metalness={0.5} roughness={0.4} />
          </mesh>
          <Picture tex={strip} w={STRIP_W} h={STRIP_H} fallback="#fbf8f1" position={[0, 0, 0.002]} />
        </group>
      )}
      {/* Right column: what I did, with the photos under it. */}
      <Picture tex={bulletsTop} w={COL_W} h={TOP_H} position={[COL_X0 + COL_W / 2, 3.5 - TOP_H / 2, 0.02]} fallback="#fbf8f1" />
      {hasBottom && (
        <Picture tex={bulletsBottom} w={COL_W} h={BOTTOM_H} position={[COL_X0 + COL_W / 2, 0.45 + BOTTOM_H / 2, 0.02]} fallback="#fbf8f1" />
      )}
      {photos.map((url, i) => (
        <Photo key={url} url={url} x={slotX(i)} y={TILES_Y} maxW={slotW - gap} maxH={TILES_H} onOpen={() => events.onPhotoClick(index, i)} />
      ))}
      {media.projects.map((p, i) => (
        <Card
          key={p.url}
          id={`${media.projectsLabel}|${p.title}|${p.note}|${p.url}`}
          make={() => drawProjectCard(media.projectsLabel, p.title, p.note, p.url)}
          url={p.url}
          x={slotX(photos.length + i)}
          y={TILES_Y}
          maxW={slotW - gap}
          maxH={TILES_H}
        />
      ))}
      {media.chart && (
        <Card
          id={JSON.stringify(media.chart)}
          make={() => drawChart(media.chart!)}
          x={slotX(tiles - 1)}
          y={TILES_Y}
          maxW={slotW - gap}
          maxH={TILES_H}
        />
      )}
      {media.plaque.length > 0 && <CreditPlaque lines={media.plaque} />}
      <ExpandBadge onOpen={() => events.onExpand(index)} />

      {/* The blade sign sticking out from the wall above the exhibit, readable from both ways down the hall. */}
      <group position={[0, 4.15, 0.9]}>
        <mesh>
          <boxGeometry args={[0.04, 0.86, 1.66]} />
          <meshStandardMaterial color="#b08a3e" metalness={0.5} roughness={0.4} />
        </mesh>
        <Picture tex={blade} w={1.6} h={0.8} rotation-y={Math.PI / 2} position={[0.025, 0, 0]} fallback="#14213a" />
        <Picture tex={blade} w={1.6} h={0.8} rotation-y={-Math.PI / 2} position={[-0.025, 0, 0]} fallback="#14213a" />
      </group>
    </group>
  );
}


// --- People ----------------------------------------------------------------------------------

/** The guide: Robot Bobby, hovering. Faces -z; waves while talking. */
function Guide({ world, talking, events }: { world: World; talking: boolean; events: SceneEvents }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const mouth = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const g = world.guide;
    root.current?.position.set(g.x, 0, g.z);
    root.current?.rotation.set(0, g.yaw, 0);
    const t = clock.elapsedTime;
    body.current?.position.set(0, 0.12 + Math.sin(t * 2.2) * 0.05, 0);
    if (arm.current) arm.current.rotation.z = talking ? 2.4 + Math.sin(t * 6) * 0.35 : 0.15;
    // His mouth opens and closes while he speaks out loud.
    if (mouth.current) mouth.current.scale.y = world.speaking ? 1 + 2.6 * Math.abs(Math.sin(t * 13) * Math.sin(t * 4.1)) : 1;
  });
  const metal = <meshStandardMaterial color="#d7e0ea" metalness={0.55} roughness={0.3} />;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    events.onGuideClick();
  };
  return (
    <group ref={root} onClick={click} {...pointer}>
      <group ref={body}>
        {/* Hover glow */}
        <mesh position={[0, 0.32, 0]}>
          <coneGeometry args={[0.2, 0.3, 20]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.16, 0]}>
          <circleGeometry args={[0.24, 24]} />
          <meshBasicMaterial color="#5eead4" transparent opacity={0.7} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <boxGeometry args={[0.6, 0.6, 0.42]} />
          {metal}
        </mesh>
        {/* Chest light */}
        <mesh position={[0, 0.84, -0.215]}>
          <circleGeometry args={[0.08, 20]} />
          <meshBasicMaterial color="#5eead4" toneMapped={false} />
        </mesh>
        {/* Arms: the right one waves. */}
        <group position={[-0.36, 1.0, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.06, 0.3, 4, 10]} />
            {metal}
          </mesh>
        </group>
        <group ref={arm} position={[0.36, 1.0, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.06, 0.3, 4, 10]} />
            {metal}
          </mesh>
        </group>
        <mesh position={[0, 1.14, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.1, 12]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
        {/* Head with a visor, eyes and a smile. */}
        <mesh position={[0, 1.42, 0]}>
          <boxGeometry args={[0.62, 0.46, 0.46]} />
          {metal}
        </mesh>
        <mesh position={[0, 1.44, -0.235]}>
          <planeGeometry args={[0.5, 0.26]} />
          <meshBasicMaterial color="#0b1020" side={THREE.DoubleSide} />
        </mesh>
        {[-0.11, 0.11].map((x) => (
          <mesh key={x} position={[x, 1.48, -0.24]}>
            <circleGeometry args={[0.045, 16]} />
            <meshBasicMaterial color="#67e8f9" toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
        <mesh ref={mouth} position={[0, 1.38, -0.24]}>
          <planeGeometry args={[0.16, 0.03]} />
          <meshBasicMaterial color="#ff4fd8" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        {/* Robot Bobby's hair: a brown top with a fringe over the visor. */}
        <mesh position={[0, 1.69, 0]}>
          <boxGeometry args={[0.66, 0.1, 0.5]} />
          <meshStandardMaterial color="#5b3a22" roughness={0.8} />
        </mesh>
        <mesh position={[0.06, 1.615, -0.235]} rotation-z={-0.12}>
          <boxGeometry args={[0.5, 0.07, 0.05]} />
          <meshStandardMaterial color="#5b3a22" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.82, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.26]} />
          <meshStandardMaterial color="#64748b" />
        </mesh>
        <mesh position={[0, 1.97, 0]}>
          <sphereGeometry args={[0.05, 12, 10]} />
          <meshBasicMaterial color="#ff4fd8" toneMapped={false} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.36, 24]} />
        <meshBasicMaterial color="#000" transparent opacity={0.15} />
      </mesh>
    </group>
  );
}

// --- Movement and camera -----------------------------------------------------------------------

const TURN_SPEED = 2.4;
/** What "Full screen" frames, in the display's own coordinates: from the credit plaque to the board's right edge, floor trim to badge. */
const FULL_W = 6.95;
const FULL_H = 3.95;
const FULL_CX = -0.36;
const FULL_CY = 1.97;
/** How far the view may tip up or down when dragged. */
const PITCH_UP = 0.45;
const PITCH_DOWN = -0.55;
/** Eye height of the visitor (the camera, in first person). */
const EYE = 1.6;
/** How close counts as "at" an exhibit: standing in front of it, not just walking past. */
const NEAR_RADIUS = 1.8;
const WALK_SPEED = 3.6;

function Controller({ layout, world, events }: { layout: MuseumLayout; world: World; events: SceneEvents }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const look = useRef(new THREE.Vector3(layout.entrance.x, 1.6, layout.entrance.z - 5));
  const lastNear = useRef(-1);
  const camYaw = useRef(world.visitor.yaw);
  const pitchRef = useRef(0);
  const bodyYaw = useRef(world.visitor.yaw);
  const lift = useRef(0);
  const wasLocked = useRef(false);
  const lockW = useRef(0);
  const freePos = useMemo(() => new THREE.Vector3(), []);
  const lockPos = useMemo(() => new THREE.Vector3(), []);
  const lockAim = useMemo(() => new THREE.Vector3(), []);
  const lockGoal = useMemo(() => new THREE.Vector3(), []);
  // Lets the page place things over the scene (the skills that fly up to the progress bar).
  const viewSize = useThree((s) => s.size);
  useEffect(() => {
    const p = new THREE.Vector3();
    world.toScreen = (x, y, z) => {
      p.set(x, y, z).project(camera);
      if (p.z > 1) return null;
      return { x: ((p.x + 1) / 2) * viewSize.width, y: ((1 - p.y) / 2) * viewSize.height };
    };
    return () => void (world.toScreen = null);
  }, [world, camera, viewSize]);
  const aimGoal = useMemo(() => new THREE.Vector3(), []);
  const size = useThree((s) => s.size);
  const head = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const v = world.visitor;
    const k = world.keys;
    // Arrow keys / W A S D walk in the direction pressed, relative to where you're looking:
    // up is ahead, down is back, left and right step sideways. Shift + left / right (and the
    // joystick's sideways push) turn the view.
    let fwd = 0;
    let side = 0;
    let turn = 0;
    if (k.has("ArrowUp") || k.has("KeyW")) fwd += 1;
    if (k.has("ArrowDown") || k.has("KeyS")) fwd -= 1;
    // Holding Shift, left and right turn instead of stepping sideways.
    const shift = k.has("ShiftLeft") || k.has("ShiftRight");
    const left = k.has("ArrowLeft") || k.has("KeyA") ? 1 : 0;
    const right = k.has("ArrowRight") || k.has("KeyD") ? 1 : 0;
    if (shift) turn += left - right;
    else side += right - left;
    fwd -= world.joy.y;
    turn -= world.joy.x;
    const walking = Math.abs(fwd) > 0.05 || Math.abs(side) > 0.05;
    const manual = walking || Math.abs(turn) > 0.05;

    // Where the view points. Only dragging the scene, the keys or the joystick turn it; just
    // moving the mouse leaves it alone. When the visitor is walked for you (a click, an arrow,
    // the tour), the view turns with them.
    if (!manual) camYaw.current += Math.atan2(Math.sin(v.yaw - bodyYaw.current), Math.cos(v.yaw - bodyYaw.current));

    // A locked view (full screen, or a moment at each tour stop) ignores dragging until it ends.
    // Walking yourself always releases it.
    if (manual && world.focus) {
      const wasZoom = world.focus.zoom;
      world.focus = null;
      if (wasZoom) events.onFocusEnd();
    }
    const focus = world.focus;
    const fex = focus ? layout.exhibits[focus.index] : undefined;
    const walkingThere = v.path.length > 0 || v.finalYaw !== null;
    let locked = false;
    const onMap = focus?.index === MAP_FOCUS;
    if (focus && (fex || onMap)) {
      if (focus.zoom || walkingThere) locked = true;
      else {
        // Count the hold in real time from arrival, whatever the frame rate.
        const now = performance.now();
        focus.endsAt ??= now + focus.hold * 1000;
        locked = now < focus.endsAt;
        if (!locked) world.focus = null;
      }
    }
    if (wasLocked.current && !locked) {
      // Hand the view back facing where it was locked, so nothing jumps.
      const dx = lockAim.x - camera.position.x;
      const dz = lockAim.z - camera.position.z;
      camYaw.current = Math.atan2(-dx, -dz);
      pitchRef.current = 0;
    }
    wasLocked.current = locked;

    // Dragging grabs the scene: drag right and the view swings left, like Street View.
    const drag = world.drag;
    if (!locked) {
      camYaw.current += drag.yaw;
      pitchRef.current = Math.min(PITCH_UP, Math.max(PITCH_DOWN, pitchRef.current + drag.pitch));
    }
    drag.yaw = 0;
    drag.pitch = 0;
    camYaw.current += turn * TURN_SPEED * dt;
    const viewYaw = camYaw.current;
    // Walking levels the view out again.
    if (walking || v.path.length) pitchRef.current *= Math.exp(-dt * 3);
    const pitch = pitchRef.current;

    let moved = false;
    if (manual) {
      if (v.path.length || v.finalYaw !== null) {
        v.path = [];
        v.finalYaw = null;
      }
      events.onManual();
    }
    if (walking) {
      const len = Math.max(1, Math.hypot(fwd, side));
      const f = fwd / len;
      const r = side / len;
      const dx = -Math.sin(viewYaw) * f + Math.cos(viewYaw) * r;
      const dz = -Math.cos(viewYaw) * f - Math.sin(viewYaw) * r;
      const step = WALK_SPEED * dt;
      const next = clampToMuseum({ x: v.x + dx * step, z: v.z + dz * step }, layout);
      moved = Math.hypot(next.x - v.x, next.z - v.z) > 1e-4;
      v.x = next.x;
      v.z = next.z;
    } else if (!manual) {
      moved = followPath(v, layout, dt, WALK_SPEED * 1.1);
    }
    // The visitor always faces where the view looks, unless a path is turning them for you.
    if (manual || (!v.path.length && v.finalYaw === null)) v.yaw = viewYaw;
    v.moving = moved;
    bodyYaw.current = v.yaw;

    // The guide walks its own path, and otherwise turns to face the visitor.
    const g = world.guide;
    g.moving = followPath(g, layout, dt, WALK_SPEED * 1.15);
    if (!g.moving && g.finalYaw === null && Math.hypot(v.x - g.x, v.z - g.z) < 9) {
      g.yaw = turnToward(g.yaw, Math.atan2(-(v.x - g.x), -(v.z - g.z)), 2 * dt);
    }

    // Which exhibit (or the map) is the visitor standing at?
    let near = nearestExhibit(v, layout.exhibits, NEAR_RADIUS);
    if (near < 0 && Math.hypot(v.x - layout.map.stand.x, v.z - layout.map.stand.z) < 3.2) near = NEAR_MAP;
    if (near !== lastNear.current) {
      lastNear.current = near;
      events.onNear(near);
    }

    // First person: the camera is the visitor's eyes. It never turns to frame things for you;
    // stopped at an exhibit, the view just tips up a touch so the whole display fits.
    const settled = !manual && !moved && !v.path.length;
    const wantUp = settled && near >= 0 ? 1 : 0;
    lift.current += (wantUp - lift.current) * (1 - Math.exp(-dt * 1.4));
    const fx = -Math.sin(viewYaw);
    const fz = -Math.cos(viewYaw);
    freePos.set(v.x, EYE, v.z);
    look.current.set(v.x + fx, EYE + Math.tan(pitch + 0.09 * lift.current), v.z + fz);
    if (locked && focus && (onMap || fex)) {
      const dir = fex?.side === "left" ? 1 : -1;
      if (onMap || !fex) {
        // The wall map faces into the foyer: back straight off it until it fills the screen.
        const m = layout.map;
        const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        const d = Math.max(((m.width + 0.3) / 2) * 1.04 / (t * (size.width / size.height)), ((m.height + 0.3) / 2) * 1.05 / t);
        lockGoal.set(m.x, m.y, d);
        aimGoal.set(m.x, m.y, 0);
      } else if (focus.zoom) {
        // Back off just far enough that the whole display (with its plaque and badge) fills the screen.
        const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
        const d = Math.max((FULL_W / 2) * 1.06 / (t * (size.width / size.height)), (FULL_H / 2) * 1.08 / t);
        const cz = fex.z - FULL_CX * Math.sin(fex.rotY);
        lockGoal.set(fex.wallX + dir * d, FULL_CY, cz);
        aimGoal.set(fex.wallX, FULL_CY, cz);
      } else if (walkingThere) {
        lockGoal.copy(freePos);
        aimGoal.set(v.x - Math.sin(v.yaw) * 3, EYE, v.z - Math.cos(v.yaw) * 3);
      } else {
        // Straight at the wall from where the visitor stands: the display on the left, the guide on the right.
        lockGoal.copy(freePos);
        aimGoal.set(fex.wallX, EYE + Math.tan(0.09) * Math.abs(fex.wallX - v.x), v.z);
      }
      if (lockW.current < 0.01) {
        lockPos.copy(camera.position);
        lockAim.copy(look.current);
      }
      // Ease by real time (not the capped physics step), so slow frames still arrive on time.
      const k = 1 - Math.exp(-Math.min(rawDt, 0.5) * 6);
      lockPos.lerp(lockGoal, k);
      lockAim.lerp(aimGoal, k);
    }
    lockW.current += ((locked ? 1 : 0) - lockW.current) * (1 - Math.exp(-Math.min(rawDt, 0.5) * 6));
    camera.position.copy(freePos).lerp(lockPos, lockW.current);
    look.current.lerp(lockAim, lockW.current);
    camera.lookAt(look.current);
    camera.updateMatrixWorld();

    // Keep the speech bubble over the guide's head; at the screen's edge when he's out of view.
    const el = world.bubble;
    if (el) {
      head.set(g.x, 2.3, g.z).project(camera);
      const behind = head.z > 1;
      let sx = ((head.x + 1) / 2) * size.width;
      let sy = ((1 - head.y) / 2) * size.height;
      if (behind) {
        sx = size.width - sx;
        sy = size.height;
      }
      const bw = el.offsetWidth;
      const bh = el.offsetHeight;
      const m = 10;
      const visible = !behind && sx > 0 && sx < size.width && sy > 0 && sy < size.height;
      const left = Math.min(Math.max(sx - bw / 2, m), size.width - bw - m);
      const top = Math.min(Math.max(sy - bh - 20, m), size.height - bh - m);
      el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      el.style.setProperty("--tail-x", `${Math.round(Math.min(Math.max(sx - left, 24), bw - 24))}px`);
      const pointsDown = visible && top + bh + 4 < sy;
      el.dataset.away = pointsDown ? "" : sx >= size.width ? "right" : sx <= 0 ? "left" : "down";
    }
  });
  return null;
}

/** Narrow (portrait) screens get a wider lens so exhibits still fit. */
function Lens() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    camera.fov = aspect < 0.8 ? 84 : aspect < 1.5 ? 76 : 70;
    camera.updateProjectionMatrix();
  }, [aspect, camera]);
  return null;
}

// --- The whole thing ---------------------------------------------------------------------------

export function MuseumScene({
  layout,
  world,
  media,
  events,
  mapTitle,
  guideTalking,
  children,
}: {
  layout: MuseumLayout;
  world: World;
  media: ExhibitMedia[];
  events: SceneEvents;
  mapTitle: string;
  guideTalking: boolean;
  children?: ReactNode;
}) {
  const phone = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  return (
    <Canvas
      className="museum-canvas"
      dpr={[1, phone ? 1.5 : 2]}
      camera={{ fov: 70, near: 0.05, far: 160, position: [layout.entrance.x, 1.6, layout.entrance.z] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onPointerMissed={() => (setCursor(""))}
    >
      <color attach="background" args={["#e9e1d2"]} />
      <fog attach="fog" args={["#e9e1d2", 28, 75]} />
      <hemisphereLight args={["#fff8ec", "#7a6a55", 1.6]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 12, 8]} intensity={0.9} />
      <Lens />
      <Rooms layout={layout} events={events} />
      <WallMap layout={layout} media={media} title={mapTitle} events={events} />
      {layout.exhibits.map((spot, i) => (
        <Exhibit key={spot.entry.id} spot={spot} index={i} media={media[i]} events={events} />
      ))}
      <Guide world={world} talking={guideTalking} events={events} />
      <Controller layout={layout} world={world} events={events} />
      {children}
    </Canvas>
  );
}
