import { useId, useMemo, type ReactNode } from "react";
import { kindInfo } from "../../shared/entryKinds";
import type { Entry } from "../../shared/schema";
import { BADGE_R, layoutMap, useLand, type MapLayout, type Marker } from "./mapLayout";
import { monogram } from "./OrgBadge";

/**
 * An old-atlas style map of every place, zoomed to fit them, with the route between them in order
 * and a seal (logo or monogram) on each. Seals that would overlap fan out around their spot.
 * `overlay` is drawn on top in the same coordinates (the journey uses it for the monster).
 */
export function BookMap({
  entries,
  hoverId,
  activeId,
  onHover,
  onOpen,
  mediaUrl,
  layout: given,
  overlay,
  half,
}: {
  entries: Entry[];
  hoverId?: string | null;
  activeId?: string | null;
  onHover?: (id: string | null) => void;
  onOpen: (entry: Entry) => void;
  mediaUrl: (src: string) => string;
  layout?: MapLayout;
  overlay?: ReactNode;
  /**
   * For the two-page map, where each page draws the whole map and shows one half: only the seals
   * on this half respond to the mouse and keyboard, so none is doubled or hidden behind the other page.
   */
  half?: "left" | "right";
}) {
  const land = useLand();
  const ids = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const layout = useMemo(() => given ?? layoutMap(entries), [given, entries]);
  const { path, route, markers, graticule, width: W, height: H } = layout;
  // Each seal carries its stop number, so the order reads at a glance.
  const order = useMemo(() => new Map(entries.map((e, i) => [e.id, i + 1])), [entries]);
  // The land outline is the heavy part; work it out once per map, not on every hover.
  const landPaths = useMemo(() => (land ? { land: path(land.land) ?? "", borders: path(land.borders) ?? "" } : null), [land, path]);

  return (
    <svg className="book-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of every place in the book">
      <defs>
        <clipPath id={`${ids}-map`}>
          <rect x="0" y="0" width={W} height={H} rx="6" />
        </clipPath>
        <clipPath id={`${ids}-badge`}>
          <circle r={BADGE_R - 2} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${ids}-map)`}>
        <rect className="book-map-sea" width={W} height={H} />
        <path className="book-map-graticule" d={graticule} />
        {landPaths && (
          <>
            <path className="book-map-land" d={landPaths.land} />
            <path className="book-map-borders" d={landPaths.borders} />
          </>
        )}
        <path className="book-map-route" d={route} />
        {markers.map((m) =>
          m.x !== m.px || m.y !== m.py ? (
            <g key={`lead-${m.entry.id}`} className="book-map-lead">
              <line x1={m.px} y1={m.py} x2={m.x} y2={m.y} />
            </g>
          ) : null,
        )}
        {markers.map((m) =>
          m.x !== m.px || m.y !== m.py ? <circle key={`dot-${m.entry.id}`} className="book-map-dot" cx={m.px} cy={m.py} r={2} /> : null,
        )}
        {markers.map((m) => {
          const ring = kindInfo(m.entry.kind).color;
          const text = m.entry.monogram ?? monogram(m.entry.org);
          const state = `${hoverId === m.entry.id ? " hover" : ""}${activeId === m.entry.id ? " active" : ""}`;
          const live = !half || (half === "left" ? m.x < W / 2 : m.x >= W / 2);
          if (!live)
            return (
              <g
                key={m.entry.id}
                className={`book-map-seal${state}`}
                transform={`translate(${m.x} ${m.y})`}
                aria-hidden
                style={{ pointerEvents: "none" }}
              >
                <SealFace m={m} ring={ring} text={text} n={order.get(m.entry.id)} clip={`url(#${ids}-badge)`} mediaUrl={mediaUrl} />
              </g>
            );
          return (
            <g
              key={m.entry.id}
              className={`book-map-seal${state}`}
              transform={`translate(${m.x} ${m.y})`}
              onMouseEnter={() => onHover?.(m.entry.id)}
              onMouseLeave={() => onHover?.(null)}
              onClick={() => onOpen(m.entry)}
              role="button"
              tabIndex={0}
              aria-label={`Stop ${order.get(m.entry.id)}: ${m.entry.org}, ${m.entry.location.label}`}
              onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), onOpen(m.entry))}
            >
              <title>{`${order.get(m.entry.id)}. ${m.entry.org} — ${m.entry.location.label}`}</title>
              <SealFace m={m} ring={ring} text={text} n={order.get(m.entry.id)} clip={`url(#${ids}-badge)`} mediaUrl={mediaUrl} />
            </g>
          );
        })}
        {overlay}
      </g>
    </svg>
  );
}

/** A seal's look: the ring, the logo or monogram, and the stop number. */
function SealFace({
  m,
  ring,
  text,
  n,
  clip,
  mediaUrl,
}: {
  m: Marker;
  ring: string;
  text: string;
  n: number | undefined;
  clip: string;
  mediaUrl: (src: string) => string;
}) {
  return (
    <>
      <circle r={BADGE_R} className="book-map-seal-bg" style={{ stroke: ring }} />
      {m.entry.logo ? (
        <image
          href={mediaUrl(m.entry.logo)}
          x={-(BADGE_R - 2)}
          y={-(BADGE_R - 2)}
          width={(BADGE_R - 2) * 2}
          height={(BADGE_R - 2) * 2}
          clipPath={clip}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <text dy="0.35em" textAnchor="middle" fontSize={text.length > 2 ? 6.5 : 8.5}>
          {text}
        </text>
      )}
      <g className="book-map-num" transform={`translate(${BADGE_R * 0.78} ${-BADGE_R * 0.78})`} aria-hidden>
        <circle r={5.2} />
        <text dy="0.36em" textAnchor="middle">
          {n}
        </text>
      </g>
    </>
  );
}
