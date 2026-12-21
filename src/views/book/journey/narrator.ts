import type { GuideId } from "./guides";

/**
 * Reads text aloud with the browser's own speech voices (free, works on a static site, nothing
 * leaves the device). Prefers a British male narrator voice when the device has one.
 * Only one thing is read at a time; `subscribe`/`speakingId` let buttons show which one.
 */

const PREFERRED = ["Daniel", "Arthur", "Oliver", "Google UK English Male", "Microsoft Ryan", "Microsoft George", "Microsoft Thomas"];

// Each monster reads with a slightly different voice.
const STYLE: Record<GuideId, { rate: number; pitch: number }> = {
  runner: { rate: 1.02, pitch: 1.05 },
  hiker: { rate: 0.9, pitch: 0.85 },
  soccer: { rate: 0.98, pitch: 1.0 },
};

export const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = speechSynthesis.getVoices();
  for (const name of PREFERRED) {
    const v = voices.find((x) => x.name.startsWith(name) && x.lang.toLowerCase().startsWith("en"));
    if (v) return v;
  }
  return voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en"));
}

let current: string | null = null;
let run = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
export const speakingId = () => current;

/** Long text is read sentence by sentence: some browsers stop a single long utterance part-way. */
function sentences(text: string): string[] {
  return (text.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

export function speak(id: string, text: string, guide: GuideId) {
  if (!canSpeak) return;
  stop();
  const myRun = ++run;
  current = id;
  emit();
  const voice = pickVoice();
  const parts = sentences(text);
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else u.lang = "en-GB";
    u.rate = STYLE[guide].rate;
    u.pitch = STYLE[guide].pitch;
    if (i === parts.length - 1) u.onend = () => myRun === run && finish();
    u.onerror = () => myRun === run && finish();
    speechSynthesis.speak(u);
  });
}

function finish() {
  current = null;
  emit();
}

export function stop() {
  run++;
  if (canSpeak) speechSynthesis.cancel();
  if (current !== null) finish();
}

// Voices load late in some browsers; asking once early makes the first read start promptly.
if (canSpeak) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.("voiceschanged", () => speechSynthesis.getVoices());
}
