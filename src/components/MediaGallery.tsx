import type { Media } from "../shared/schema";
import { useProfile } from "../app/ProfileContext";
import "./MediaGallery.css";

/** YouTube/Vimeo page URL → embeddable URL, or null if it isn't one. */
function embedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

function MediaItem({ item }: { item: Media }) {
  const { mediaUrl } = useProfile();
  const src = mediaUrl(item.src);
  const caption = item.caption && <figcaption>{item.caption}</figcaption>;

  switch (item.type) {
    case "image":
      return (
        <figure className="media-item">
          <img src={src} alt={item.caption ?? ""} loading="lazy" />
          {caption}
        </figure>
      );
    case "video": {
      const embed = embedUrl(src);
      return (
        <figure className="media-item">
          {embed ? (
            <iframe src={embed} title={item.caption ?? "Video"} allowFullScreen loading="lazy" />
          ) : (
            <video src={src} controls preload="metadata" />
          )}
          {caption}
        </figure>
      );
    }
    default:
      return (
        <a className="media-link" href={src} target="_blank" rel="noopener noreferrer">
          <span aria-hidden>{item.type === "article" ? "📰" : "🔗"}</span>
          <span>
            <strong>{item.caption ?? src}</strong>
            <small>{new URL(src, location.href).hostname}</small>
          </span>
        </a>
      );
  }
}

export function MediaGallery({ media }: { media: Media[] }) {
  if (!media.length) return null;
  return (
    <div className="media-gallery">
      {media.map((m) => <MediaItem key={m.id} item={m} />)}
    </div>
  );
}
