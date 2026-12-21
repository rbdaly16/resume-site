import { Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { kindInfo } from "../../../shared/entryKinds";
import type { CreateWorldMap, MapPin } from "./types";

/** Free vector tiles, no API key. Swap the URL to change the map style. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const ROUTE_SOURCE = "tour-route";

// MapLibre finds its worker relative to its own file, which breaks once Vite bundles it.
// Pointing at the worker explicitly works in dev and in the built site.
setWorkerUrl(workerUrl);

export const createMapLibreWorld: CreateWorldMap = (container, start) => {
  const map = new MapLibreMap({
    container,
    style: STYLE_URL,
    center: [start.lng, start.lat],
    zoom: start.zoom,
    attributionControl: { compact: true },
    renderWorldCopies: false,
  });

  // MapLibre only listens for window resizes; the container also changes size when the console slides in.
  const resizer = new ResizeObserver(() => map.resize());
  resizer.observe(container);

  let markers: Marker[] = [];
  let routeCoords: [number, number][] = [];

  function drawRoute() {
    const data = {
      type: "Feature" as const,
      properties: {},
      geometry: { type: "LineString" as const, coordinates: routeCoords },
    };
    const source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
    if (source) {
      source.setData(data);
      return;
    }
    map.addSource(ROUTE_SOURCE, { type: "geojson", data });
    map.addLayer({
      id: ROUTE_SOURCE,
      type: "line",
      source: ROUTE_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#ff5fa2", "line-width": 3, "line-dasharray": [1.5, 1.5], "line-opacity": 0.9 },
    });
  }

  map.on("style.load", () => {
    map.setProjection({ type: "globe" });
    drawRoute();
  });

  return {
    setPins(pins: MapPin[], onClick) {
      markers.forEach((m) => m.remove());
      markers = pins.map((pin, i) => {
        const el = document.createElement("button");
        el.className = "world-pin";
        el.type = "button";
        el.style.setProperty("--kind", kindInfo(pin.kind).color);
        el.title = `${pin.number}. ${pin.title}`;
        el.setAttribute("aria-label", `Stop ${pin.number}: ${pin.title}`);
        el.innerHTML = `<span class="world-pin-num">${pin.number}</span>${
          pin.logo
            ? `<img class="world-pin-logo" src="${encodeURI(pin.logo)}" alt="" aria-hidden="true">`
            : `<span class="world-pin-emoji" aria-hidden="true">${kindInfo(pin.kind).emoji}</span>`
        }`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onClick(i);
        });
        return new Marker({ element: el, anchor: "bottom" }).setLngLat([pin.lng, pin.lat]).addTo(map);
      });
      routeCoords = pins.map((p) => [p.lng, p.lat]);
      if (map.isStyleLoaded()) drawRoute();
    },
    setActive(index) {
      markers.forEach((m, i) => m.getElement().classList.toggle("active", i === index));
    },
    flyTo({ lng, lat, zoom }, durationMs) {
      map.flyTo({ center: [lng, lat], zoom, duration: durationMs, essential: true });
    },
    destroy() {
      resizer.disconnect();
      map.remove();
    },
  };
};
