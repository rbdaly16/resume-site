import { useState } from "react";
import type { TabProps } from "../tabs";
import { chronological, formatRange } from "../../../src/shared/dates";
import { kindInfo } from "../../../src/shared/entryKinds";
import { TextArea, TextInput, opt } from "../components/fields";

/** Suggested philosophy questions. Edit this list freely. */
const SUGGESTED = [
  "What does a good life look like to you?",
  "What's a belief you changed your mind about, and why?",
  "What do you want people to say about working with you?",
  "What's the best piece of advice you've ever been given?",
  "What problem in the world do you most want to help solve?",
  "How do you make hard decisions?",
  "What does success mean to you, beyond your career?",
  "What are you curious about right now?",
  "When do you feel most like yourself?",
  "What would you tell yourself ten years ago?",
];
const MAX = 10;
const SUGGESTED_MIN = 2;

/** Optional questions that make the stories (and later the AI agent) sound like you. */
export function QuestionsTab({ profile, draft }: TabProps) {
  const [custom, setCustom] = useState("");
  const entries = chronological(profile.entries);
  const asked = new Set(profile.philosophy.map((q) => q.question));
  const full = profile.philosophy.length >= MAX;

  const setEntry = (id: string, patch: { whyStarted?: string; whyLeft?: string; learned?: string; learnedTitle?: string }) =>
    draft.update((p) => ({ ...p, entries: p.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  const setPhilosophy = (fn: (q: typeof profile.philosophy) => typeof profile.philosophy) =>
    draft.update((p) => ({ ...p, philosophy: fn(p.philosophy) }));

  return (
    <div className="studio-stack">
      <p className="studio-banner subtle">
        Everything here is optional. Your answers give the SPAR stories their “why”, and they'll teach the future AI agent how you think.
        Stories marked out of date in the Stories tab can be rewritten to use new answers.
      </p>

      <section className="card studio-stack">
        <h2>Why you started and why you moved on</h2>
        {entries.map((e, i) => (
          <div key={e.id} className="question-entry">
            <p>
              {kindInfo(e.kind).emoji} <strong>{e.title}</strong> · {e.org} <span className="muted">({formatRange(e, true)})</span>
            </p>
            <div className="studio-grid">
              <TextArea
                rows={2}
                placeholder={i === 0 ? "Why did you start this?" : `Why did you move here from ${entries[i - 1].org}?`}
                value={e.whyStarted}
                onChange={(v) => setEntry(e.id, { whyStarted: opt(v) })}
              />
              <TextArea
                rows={2}
                placeholder={e.end ? "Why did it end, or why did you move on?" : "(Still going — skip, or say what's next)"}
                value={e.whyLeft}
                onChange={(v) => setEntry(e.id, { whyLeft: opt(v) })}
              />
            </div>
            <TextArea
              rows={2}
              placeholder="One thing you learned there (shown at the bottom of this chapter's photo page)"
              value={e.learned}
              onChange={(v) => setEntry(e.id, { learned: opt(v) })}
            />
            <TextInput
              placeholder={'Its heading (optional), e.g. "One thing that stuck with me"'}
              maxLength={60}
              value={e.learnedTitle}
              onChange={(v) => setEntry(e.id, { learnedTitle: opt(v) })}
            />
          </div>
        ))}
      </section>

      <section className="card studio-stack">
        <h2>A few bigger questions</h2>
        <p className="muted">
          Pick between {SUGGESTED_MIN} and {MAX}. {profile.philosophy.length} chosen.
        </p>
        {profile.philosophy.map((q, i) => (
          <div key={q.question} className="question-entry">
            <div className="studio-row">
              <strong className="grow">{q.question}</strong>
              <button className="icon-button" title="Remove question" onClick={() => setPhilosophy((qs) => qs.filter((_, j) => j !== i))}>✕</button>
            </div>
            <TextArea rows={3} value={q.answer} onChange={(answer) => setPhilosophy((qs) => qs.map((x, j) => (j === i ? { ...x, answer } : x)))} />
          </div>
        ))}

        {!full && (
          <>
            <div className="chip-list">
              {SUGGESTED.filter((q) => !asked.has(q)).map((q) => (
                <button key={q} className="chip" onClick={() => setPhilosophy((qs) => [...qs, { question: q, answer: "" }])}>+ {q}</button>
              ))}
            </div>
            <form className="studio-row" onSubmit={(e) => {
              e.preventDefault();
              if (custom.trim() && !asked.has(custom.trim())) setPhilosophy((qs) => [...qs, { question: custom.trim(), answer: "" }]);
              setCustom("");
            }}>
              <input className="grow" placeholder="Or write your own question" value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button className="button ghost" disabled={!custom.trim()}>Add</button>
            </form>
          </>
        )}
        {full && <p className="muted">That's the maximum of {MAX}. Remove one to add another.</p>}
      </section>
    </div>
  );
}
