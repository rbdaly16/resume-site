import { useEffect, useRef } from "react";
import { Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(workerUrl);

/** Click the map to move the pin. */
export function LocationPicker({ lat, lng, onPick }: { lat: number; lng: number; onPick: (lat: number, lng: number) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    const m = new MapLibreMap({
      container: el.current!,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [lng, lat],
      zoom: 3,
      attributionControl: { compact: true },
    });
    marker.current = new Marker({ color: "#ff5fa2", draggable: true }).setLngLat([lng, lat]).addTo(m);
    marker.current.on("dragend", () => {
      const p = marker.current!.getLngLat();
      onPickRef.current(round(p.lat), round(p.lng));
    });
    m.on("click", (e) => {
      marker.current!.setLngLat(e.lngLat);
      onPickRef.current(round(e.lngLat.lat), round(e.lngLat.lng));
    });
    map.current = m;
    return () => m.remove();
    // Created once; later changes move the pin below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    marker.current?.setLngLat([lng, lat]);
  }, [lat, lng]);

  return <div ref={el} className="location-picker" />;
}

const round = (n: number) => Math.round(n * 10000) / 10000;
