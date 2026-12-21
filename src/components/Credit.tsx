import type { Entry } from "../shared/schema";

type Media = Entry["media"][number];

/** "Photo: GuardianH · CC BY-SA 4.0 · Wikimedia Commons", linked to the source. */
export function Credit({ photo }: { photo: Media }) {
  if (!photo.license && !photo.credit && !photo.sourceUrl) return null;
  const from = photo.sourceUrl?.includes("wikimedia.org") ? "Wikimedia Commons" : photo.sourceUrl ? "source" : null;
  const parts = [photo.credit ? `Photo: ${photo.credit}` : "Photo", photo.license].filter(Boolean).join(" · ");
  return (
    <span className="credit">
      {parts}
      {from && (
        <>
          {" · "}
          <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
            {from}
          </a>
        </>
      )}
    </span>
  );
}
