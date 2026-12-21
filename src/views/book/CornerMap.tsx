import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Entry } from "../../shared/schema";
import { BookMap } from "./BookMap";
import type { MapLayout } from "./mapLayout";

type MediaUrl = (src: string) => string;

/** Four little corner brackets: the "make it bigger" icon (no arrows). */
function ExpandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
    </svg>
  );
}

/** The whole map over the whole screen. Picking a place closes it and opens that place. */
export function MapOverlay({
  entries,
  activeId,
  mediaUrl,
  layout,
  overlay,
  onPick,
  onClose,
}: {
  entries: Entry[];
  activeId?: string | null;
  mediaUrl: MediaUrl;
  layout?: MapLayout;
  overlay?: ReactNode;
  onPick: (entry: Entry) => void;
  onClose: () => void;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const hovered = entries.find((e) => e.id === hoverId);

  return (
    <div className="map-overlay" role="dialog" aria-modal="true" aria-label="Map of every place" onClick={onClose}>
      <div className="map-overlay-frame" onClick={(e) => e.stopPropagation()}>
        <BookMap
          entries={entries}
          layout={layout}
          activeId={activeId}
          hoverId={hoverId}
          onHover={setHoverId}
          mediaUrl={mediaUrl}
          overlay={overlay}
          onOpen={(e) => {
            onClose();
            onPick(e);
          }}
        />
        <p className="map-overlay-caption">
          {hovered ? (
            <>
              <strong>{hovered.org}</strong> · {hovered.location.label}
            </>
          ) : (
            "Tap a seal to go there."
          )}
        </p>
      </div>
      <button ref={closeRef} className="map-overlay-close" onClick={onClose}>
        Close map
      </button>
    </div>
  );
}

/** Small map in the bottom-right corner, always showing where the current page takes place. */
export function CornerMap({
  entries,
  activeId,
  mediaUrl,
  onPick,
}: {
  entries: Entry[];
  activeId?: string | null;
  mediaUrl: MediaUrl;
  onPick: (entry: Entry) => void;
}) {
  const [big, setBig] = useState(false);
  const active = entries.find((e) => e.id === activeId);
  return (
    <>
      <div className="corner-map">
        <BookMap entries={entries} activeId={activeId} mediaUrl={mediaUrl} onOpen={onPick} />
        {active && <span className="corner-map-label">{active.location.label}</span>}
        <MapExpandButton onClick={() => setBig(true)} />
      </div>
      {big && <MapOverlay entries={entries} activeId={activeId} mediaUrl={mediaUrl} onPick={onPick} onClose={() => setBig(false)} />}
    </>
  );
}

export function MapExpandButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="map-expand" onClick={onClick} aria-label="Show the map full screen" title="Full screen">
      <ExpandIcon />
    </button>
  );
}
