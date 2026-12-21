import { useCallback, useEffect, useRef, useState } from "react";
import { parseProfile, type Profile } from "../../src/shared/schema";
import { api } from "./api";

export type SaveState = { kind: "saved" } | { kind: "saving" } | { kind: "dirty" } | { kind: "invalid"; errors: string[] } | { kind: "error"; message: string };

const AUTOSAVE_MS = 700;

/**
 * The profile being edited. Every change is checked against the same schema the site
 * uses and saved automatically a moment later, but only when it's valid.
 */
export function useDraft(handle: string) {
  const [draft, setDraft] = useState<Profile | null>(null);
  const [loadErrors, setLoadErrors] = useState<string[] | null>(null);
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  const pending = useRef<Profile | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setDraft(null);
    setLoadErrors(null);
    api.load(handle).then((raw) => {
      const parsed = parseProfile(raw);
      if (parsed.ok) setDraft(parsed.profile);
      else setLoadErrors(parsed.errors);
    });
  }, [handle]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    setSave({ kind: "saving" });
    try {
      await api.save(handle, next);
      setSave(pending.current ? { kind: "dirty" } : { kind: "saved" });
    } catch (e) {
      setSave({ kind: "error", message: (e as Error).message });
    }
  }, [handle]);

  /** Apply an edit. Pass a function to build on the latest draft. */
  const update = useCallback(
    (change: Profile | ((p: Profile) => Profile)) => {
      setDraft((current) => {
        if (!current) return current;
        const next = typeof change === "function" ? change(current) : change;
        const parsed = parseProfile(next);
        window.clearTimeout(timer.current);
        if (!parsed.ok) {
          pending.current = null;
          setSave({ kind: "invalid", errors: parsed.errors });
        } else {
          pending.current = next;
          setSave({ kind: "dirty" });
          timer.current = window.setTimeout(flush, AUTOSAVE_MS);
        }
        return next;
      });
    },
    [flush],
  );

  /** Replace the draft with a profile the server already saved (after an AI action). */
  const replaceSaved = useCallback((profile: Profile) => {
    window.clearTimeout(timer.current);
    pending.current = null;
    setDraft(profile);
    setSave({ kind: "saved" });
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { draft, loadErrors, save, update, flush, replaceSaved };
}

export type Draft = ReturnType<typeof useDraft>;
