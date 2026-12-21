import type { CSSProperties } from "react";
import { kindInfo } from "../../shared/entryKinds";
import type { Entry } from "../../shared/schema";

const SMALL_WORDS = new Set(["of", "the", "for", "and", "at", "&", "a", "an"]);

/** "College of the Holy Cross" → "CHC", "Entergy" → "E". Used until a real logo is added. */
export function monogram(org: string): string {
  const words = org.split(",")[0].split(/\s+/).filter((w) => w && !SMALL_WORDS.has(w.toLowerCase()));
  if (words.length <= 1) return (words[0]?.[0] ?? "?").toUpperCase();
  return words.map((w) => w[0].toUpperCase()).join("").slice(0, 3);
}

/** An organisation's logo in a round seal, or its monogram when there is no logo yet. */
export function OrgBadge({ entry, size = 36, mediaUrl }: { entry: Entry; size?: number; mediaUrl: (src: string) => string }) {
  const ring = kindInfo(entry.kind).color;
  const style = { width: size, height: size, "--ring": ring } as CSSProperties;
  if (entry.logo) {
    return (
      <span className="org-badge has-logo" style={style}>
        <img src={mediaUrl(entry.logo)} alt="" />
      </span>
    );
  }
  const text = entry.monogram ?? monogram(entry.org);
  return (
    <span className="org-badge" style={{ ...style, fontSize: size * (text.length > 2 ? 0.3 : 0.38) }} aria-hidden>
      {text}
    </span>
  );
}
