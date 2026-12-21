import { useEffect, useRef, useState, type ReactNode } from "react";
import { useProfile } from "../app/ProfileContext";
import { CONTACT_ICONS, contactItems } from "./contactLinks";
import "./TopBar.css";

/**
 * A slim bar across the top of the full-screen views: whatever the view puts on the left,
 * and on the right a Contact menu (never the phone) and a link to the PDF résumé.
 */
export function TopBar({ left, tone = "dark", showPdf = true }: { left?: ReactNode; tone?: "dark" | "neon"; showPdf?: boolean }) {
  const { profile, mediaUrl } = useProfile();
  const items = contactItems(profile).filter((i) => i.kind !== "phone");
  const pdf = profile.resumePdf ? mediaUrl(profile.resumePdf) : undefined;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <nav className={`topbar topbar-${tone}`} aria-label="Contact and résumé">
      <div className="topbar-left">{left}</div>
      <div className="topbar-right">
        {items.length > 0 && (
          <div className="topbar-contact" ref={ref}>
            <button type="button" className="topbar-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
              Contact <span aria-hidden>▾</span>
            </button>
            {open && (
              <ul className="topbar-menu" role="menu">
                {items.map((item) => (
                  <li key={item.href} role="none">
                    <a
                      role="menuitem"
                      href={item.href}
                      {...(item.external ? { target: "_blank", rel: "noreferrer" } : {})}
                      onClick={() => setOpen(false)}
                    >
                      <span className="topbar-menu-icon">{CONTACT_ICONS[item.kind](20)}</span>
                      <span>
                        <span className="topbar-menu-label">{item.label}</span>
                        <span className="topbar-menu-desc">{item.description}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {pdf && showPdf && (
          <a className="topbar-btn" href={pdf} target="_blank" rel="noreferrer">
            Résumé PDF
          </a>
        )}
      </div>
    </nav>
  );
}
