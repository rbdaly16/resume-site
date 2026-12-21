import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * Every way to view a profile. Each view is a self-contained folder that reads the
 * profile from ProfileContext. To add a view, add an entry here.
 */
export type ViewDef = {
  id: string;
  label: string;
  icon: string;
  Component: LazyExoticComponent<ComponentType>;
  /** Reachable by ?view=<id> but not listed in the header. */
  hidden?: boolean;
  /** Takes over the whole screen: no site header. */
  fullscreen?: boolean;
};

export const VIEWS: ViewDef[] = [
  // The landing page: a plain door to the PDF résumé and a future door to the museum.
  { id: "doors", label: "Welcome", icon: "🚪", Component: lazy(() => import("./doors/DoorsView")), fullscreen: true, hidden: true },
  { id: "pdf", label: "Résumé PDF", icon: "📄", Component: lazy(() => import("./pdf/PdfView")), fullscreen: true, hidden: true },
  { id: "resume", label: "Résumé", icon: "📄", Component: lazy(() => import("./resume/ResumeView")), hidden: true },
  // The future door: a walkable 3D museum of the profile.
  { id: "museum", label: "Museum", icon: "🏛️", Component: lazy(() => import("./museum/MuseumView")), fullscreen: true, hidden: true },
  // The earlier future door, kept: a space voyage hosted by Robot Bobby.
  { id: "voyage", label: "Voyage", icon: "🚀", Component: lazy(() => import("./voyage/VoyageView")), fullscreen: true, hidden: true },
  // Retired or on hold; still reachable with ?view=book / ?view=home / ?view=world.
  { id: "book", label: "Book", icon: "📖", Component: lazy(() => import("./book/BookView")), fullscreen: true, hidden: true },
  { id: "home", label: "Home", icon: "🏠", Component: lazy(() => import("./home/HomeView")), hidden: true },
  { id: "world", label: "World", icon: "🌍", Component: lazy(() => import("./world/WorldView")), hidden: true },
];

export const DEFAULT_VIEW = VIEWS[0];

export function findView(id: string | null): ViewDef {
  return VIEWS.find((v) => v.id === id) ?? DEFAULT_VIEW;
}
