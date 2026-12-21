import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Directory } from "./app/Directory";
import { ProfilePage } from "./app/ProfilePage";
import { NotFound } from "./app/NotFound";
import { reloadForNewBuild } from "./app/staleBuild";
import "./styles/base.css";

// A view's file failed to load because a newer build replaced it: reload once to pick it up.
window.addEventListener("vite:preloadError", (e) => {
  if (reloadForNewBuild()) e.preventDefault();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Routes>
        <Route path="/" element={<Directory />} />
        <Route path="/:handle" element={<ProfilePage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
