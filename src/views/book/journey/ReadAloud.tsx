import { createContext, useContext, useEffect, useId, useSyncExternalStore } from "react";
import { GUIDES, GuideMonster, type Guide } from "./guides";
import { canSpeak, speak, speakingId, stop, subscribe } from "./narrator";

/** The guide who reads pages aloud: the visitor's chosen monster (the runner until they choose). */
export const ReaderGuide = createContext<Guide>(GUIDES[0]);

/** "Hear the story": the guide reads the chapter's story aloud. Sits in the page's top corner. */
export function ReadAloud({ text }: { text: string }) {
  const guide = useContext(ReaderGuide);
  const id = useId();
  const reading = useSyncExternalStore(subscribe, speakingId) === id;

  // Stop if this page goes away (a page turn, closing the book) while it's being read.
  useEffect(() => () => void (speakingId() === id && stop()), [id]);

  if (!canSpeak) return null;

  const toggle = () => (reading ? stop() : speak(id, text, guide.id));

  return (
    <button
      className={`read-aloud${reading ? " reading" : ""}`}
      onClick={toggle}
      aria-pressed={reading}
      title={reading ? "Stop the story" : `The ${guide.name.toLowerCase()} tells you the story of this chapter`}
    >
      <span className="read-aloud-face">
        <GuideMonster guide={guide} size={26} />
      </span>
      {reading ? (
        <>
          <span className="read-aloud-bars" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          Stop
        </>
      ) : (
        "Hear the story"
      )}
    </button>
  );
}
