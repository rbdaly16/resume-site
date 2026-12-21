import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The museum guide's voice: the browser's own speech synthesis (no server, no audio files). It is a
 * stock synthetic voice, never an imitation of a real person.
 */

/**
 * Google US English first (Chrome's own voice). Browsers without it fall back to similar clear,
 * natural US voices: Edge's neural "Natural" ones, then the macOS/iOS and Windows ones.
 */
const PREFERRED = [
  /^Google US English$/,
  /^Microsoft (Aria|Jenny|Ava|Emma|Michelle).*Natural/i,
  /^Samantha( |$)/,
  /^Microsoft Zira/,
  /Natural/i,
];

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  for (const want of PREFERRED) {
    const v = voices.find((v) => want.test(v.name) && v.lang.toLowerCase().startsWith("en-us")) ?? voices.find((v) => want.test(v.name));
    if (v) return v;
  }
  return voices.find((v) => v.default) ?? voices[0] ?? null;
}

/**
 * Sentence-sized pieces. Some browsers cut long utterances off after ~15 s, so a story is
 * queued as several short ones.
 */
export function speechChunks(text: string, max = 180): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [];
  const out: string[] = [];
  for (const s of sentences.map((s) => s.trim()).filter(Boolean)) {
    const last = out[out.length - 1];
    if (last && last.length + s.length + 1 <= max) out[out.length - 1] = `${last} ${s}`;
    else out.push(s);
  }
  return out;
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

/** Say things, stop, and know whether he's talking. `onSpeaking` mirrors that for the 3D scene. */
export function useRobotVoice(onSpeaking?: (speaking: boolean) => void) {
  const supported = speechSupported();
  const [speaking, setSpeaking] = useState(false);
  /** The same, readable right away (state lags a render). */
  const speakingRef = useRef(false);
  /** Bumped on every say/stop, so callbacks from an older utterance are ignored. */
  const run = useRef(0);
  const report = useRef(onSpeaking);
  report.current = onSpeaking;
  const set = useCallback((v: boolean) => {
    speakingRef.current = v;
    setSpeaking(v);
    report.current?.(v);
  }, []);

  const stop = useCallback(() => {
    if (!supported) return;
    run.current++;
    window.speechSynthesis.cancel();
    set(false);
  }, [supported, set]);

  const say = useCallback(
    (text: string) => {
      if (!supported) return;
      const id = ++run.current;
      window.speechSynthesis.cancel();
      const chunks = speechChunks(text);
      if (!chunks.length) return set(false);
      const voice = pickVoice();
      chunks.forEach((chunk, i) => {
        const u = new SpeechSynthesisUtterance(chunk);
        if (voice) u.voice = voice;
        u.lang = voice?.lang ?? "en-US";
        // A natural voice, a shade lower: friendly, with just a hint of robot.
        u.pitch = 0.92;
        u.rate = 1.0;
        if (i === chunks.length - 1) {
          u.onend = () => run.current === id && set(false);
        }
        u.onerror = () => run.current === id && set(false);
        window.speechSynthesis.speak(u);
      });
      set(true);
    },
    [supported, set],
  );

  // Voices load late in some browsers; asking once wakes them up. Leaving the page stops him.
  useEffect(() => {
    if (!supported) return;
    window.speechSynthesis.getVoices();
    return () => {
      run.current++;
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { supported, speaking, speakingRef, say, stop };
}
