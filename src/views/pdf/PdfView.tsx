import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useProfile } from "../../app/ProfileContext";
import { TopBar } from "../../components/TopBar";
import "./pdf.css";

/** The plain door: the PDF résumé, full screen, and nothing else. */
export default function PdfView() {
  const { profile, mediaUrl } = useProfile();
  const [, setParams] = useSearchParams();
  const pdf = profile.resumePdf ? mediaUrl(profile.resumePdf) : undefined;

  useEffect(() => {
    document.title = `${profile.name} — Résumé`;
  }, [profile.name]);

  return (
    <main className="pdf-view">
      <TopBar
        showPdf={false}
        left={
          <>
            <button type="button" className="topbar-btn" onClick={() => setParams({})}>
              ← Doors
            </button>
            {pdf && (
              <a className="topbar-btn" href={pdf} download>
                Download
              </a>
            )}
          </>
        }
      />
      {pdf ? (
        <object className="pdf-frame" data={`${pdf}#view=FitH`} type="application/pdf" aria-label={`${profile.name}'s résumé`}>
          <p className="pdf-fallback">
            Your browser can't show the PDF here. <a href={pdf}>Open the résumé PDF</a>.
          </p>
        </object>
      ) : (
        <p className="pdf-fallback">No PDF résumé yet.</p>
      )}
    </main>
  );
}
