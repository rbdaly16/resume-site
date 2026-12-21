import {
  geoDistance,
  geoGraticule10,
  geoInterpolate,
  geoOrthographic,
  geoPath,
  type GeoPermissibleObjects,
} from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { kindInfo } from "../../../shared/entryKinds";
import type { Camera, CreateWorldMap, MapPin } from "./types";

/**
 * A globe drawn as SVG: no WebGL needed. Used when the browser can't run the 3D map.
 * Less detail than real map tiles (countries only, no streets or labels), but the same
 * behaviour: pins, route, fly-to, drag to spin, scroll to zoom.
 */

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 6;
const SVG_NS = "http://www.w3.org/2000/svg";

const svgEl = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string> = {}) => {
  const el = document.createElementNS(SVG_NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export const createSvgWorld: CreateWorldMap = (container, start) => {
  let camera: Camera = { ...start };
  let width = container.clientWidth || 800;
  let height = container.clientHeight || 600;
  let land: GeoPermissibleObjects | null = null;
  let borders: GeoPermissibleObjects | null = null;
  let pins: MapPin[] = [];
  let pinEls: HTMLButtonElement[] = [];
  let anim = 0;

  // --- DOM ---
  const root = document.createElement("div");
  root.className = "svg-globe";
  const svg = svgEl("svg", { class: "svg-globe-svg" });
  const defs = svgEl("defs");
  defs.innerHTML = `
    <radialGradient id="svg-globe-ocean" cx="40%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#1e4d7a"/><stop offset="100%" stop-color="#0a1f3a"/>
    </radialGradient>
    <radialGradient id="svg-globe-glow" r="50%">
      <stop offset="82%" stop-color="#5b9dff" stop-opacity="0.35"/><stop offset="100%" stop-color="#5b9dff" stop-opacity="0"/>
    </radialGradient>`;
  const glow = svgEl("circle", { fill: "url(#svg-globe-glow)" });
  const sphere = svgEl("path", { class: "svg-globe-sphere", fill: "url(#svg-globe-ocean)" });
  const graticule = svgEl("path", { class: "svg-globe-graticule" });
  const landPath = svgEl("path", { class: "svg-globe-land" });
  const borderPath = svgEl("path", { class: "svg-globe-borders" });
  const route = svgEl("path", { class: "svg-globe-route" });
  svg.append(defs, glow, sphere, graticule, landPath, borderPath, route);
  const pinLayer = document.createElement("div");
  pinLayer.className = "svg-globe-pins";
  root.append(svg, pinLayer);
  container.append(root);

  const projection = geoOrthographic().clipAngle(90).precision(0.5);
  const path = geoPath(projection);
  const radius = (zoom: number) => Math.min(width, height) * 0.42 * Math.pow(2, zoom - 1.2);

  function render() {
    const r = radius(camera.zoom);
    projection.rotate([-camera.lng, -camera.lat]).scale(r).translate([width / 2, height / 2]);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    glow.setAttribute("cx", String(width / 2));
    glow.setAttribute("cy", String(height / 2));
    glow.setAttribute("r", String(r * 1.12));
    sphere.setAttribute("d", path({ type: "Sphere" }) ?? "");
    graticule.setAttribute("d", path(geoGraticule10()) ?? "");
    landPath.setAttribute("d", land ? path(land) ?? "" : "");
    borderPath.setAttribute("d", borders ? path(borders) ?? "" : "");
    route.setAttribute(
      "d",
      pins.length > 1 ? path({ type: "LineString", coordinates: pins.map((p) => [p.lng, p.lat]) }) ?? "" : "",
    );

    const center: [number, number] = [camera.lng, camera.lat];
    pins.forEach((pin, i) => {
      const el = pinEls[i];
      const visible = geoDistance([pin.lng, pin.lat], center) < Math.PI / 2 - 0.05;
      const xy = visible ? projection([pin.lng, pin.lat]) : null;
      el.style.display = xy ? "" : "none";
      if (xy) el.style.transform = `translate(${xy[0]}px, ${xy[1]}px) translate(-50%, -100%)`;
    });
  }

  // Map data loads in its own small chunk; the globe draws as soon as it arrives.
  import("world-atlas/countries-110m.json").then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
    land = feature(topo, topo.objects.land);
    borders = mesh(topo, topo.objects.countries, (a, b) => a !== b);
    render();
  });

  // --- Interaction: drag to spin, wheel to zoom ---
  let drag: { x: number; y: number; cam: Camera } | null = null;
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest(".world-pin")) return;
    cancelAnimationFrame(anim);
    drag = { x: e.clientX, y: e.clientY, cam: { ...camera } };
    svg.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const degPerPx = 180 / Math.PI / radius(camera.zoom);
    camera = {
      ...camera,
      lng: drag.cam.lng - (e.clientX - drag.x) * degPerPx,
      lat: clamp(drag.cam.lat + (e.clientY - drag.y) * degPerPx, -80, 80),
    };
    render();
  };
  const onUp = () => (drag = null);
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    cancelAnimationFrame(anim);
    camera = { ...camera, zoom: clamp(camera.zoom - e.deltaY * 0.002, MIN_ZOOM, MAX_ZOOM) };
    render();
  };
  svg.addEventListener("pointerdown", onDown);
  svg.addEventListener("pointermove", onMove);
  svg.addEventListener("pointerup", onUp);
  svg.addEventListener("pointercancel", onUp);
  svg.addEventListener("wheel", onWheel, { passive: false });

  const resize = new ResizeObserver(() => {
    width = container.clientWidth || width;
    height = container.clientHeight || height;
    render();
  });
  resize.observe(container);
  render();

  return {
    setPins(next, onClick) {
      pinEls.forEach((el) => el.remove());
      pins = next;
      pinEls = next.map((pin, i) => {
        const el = document.createElement("button");
        el.type = "button";
        el.className = "world-pin";
        el.style.setProperty("--kind", kindInfo(pin.kind).color);
        el.title = `${pin.number}. ${pin.title}`;
        el.setAttribute("aria-label", `Stop ${pin.number}: ${pin.title}`);
        el.innerHTML = `<span class="world-pin-num">${pin.number}</span>${
          pin.logo
            ? `<img class="world-pin-logo" src="${encodeURI(pin.logo)}" alt="" aria-hidden="true">`
            : `<span class="world-pin-emoji" aria-hidden="true">${kindInfo(pin.kind).emoji}</span>`
        }`;
        el.addEventListener("click", () => onClick(i));
        pinLayer.append(el);
        return el;
      });
      render();
    },
    setActive(index) {
      pinEls.forEach((el, i) => el.classList.toggle("active", i === index));
    },
    flyTo(target, durationMs) {
      cancelAnimationFrame(anim);
      const to: Camera = { ...target, zoom: clamp(target.zoom, MIN_ZOOM, MAX_ZOOM) };
      if (durationMs <= 0) {
        camera = to;
        render();
        return;
      }
      const from = { ...camera };
      const along = geoInterpolate([from.lng, from.lat], [to.lng, to.lat]);
      // Zoom out partway on long trips, like a plane climbing, then back in.
      const distance = geoDistance([from.lng, from.lat], [to.lng, to.lat]);
      const climb = Math.min(Math.max(from.zoom, to.zoom) - 1, distance * 2.5);
      const t0 = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / durationMs);
        const e = easeInOut(t);
        const [lng, lat] = along(e);
        const zoom = from.zoom + (to.zoom - from.zoom) * e - Math.max(0, climb) * Math.sin(Math.PI * e);
        camera = { lng, lat, zoom: clamp(zoom, MIN_ZOOM, MAX_ZOOM) };
        render();
        if (t < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    },
    destroy() {
      cancelAnimationFrame(anim);
      resize.disconnect();
      root.remove();
    },
  };
};

/** True when the browser can create a WebGL2 context (what the 3D map needs). */
export function supportsWebGL2(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}
