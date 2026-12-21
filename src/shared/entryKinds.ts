/**
 * Every kind of timeline entry, in one place. To add a kind, add a line here;
 * the schema, timeline markers, globe pins and legend all read from this list.
 */
export const ENTRY_KINDS = {
  education: { label: "Education", emoji: "🎓", color: "#a78bfa" },
  job: { label: "Job", emoji: "💼", color: "#5b9dff" },
  course: { label: "Course / Bootcamp", emoji: "💻", color: "#22d3ee" },
  internship: { label: "Internship", emoji: "🧪", color: "#38bdf8" },
  founder: { label: "Founded", emoji: "🚀", color: "#f97316" },
  volunteer: { label: "Volunteer", emoji: "🤝", color: "#34d399" },
  award: { label: "Award", emoji: "🏆", color: "#facc15" },
  other: { label: "Other", emoji: "✨", color: "#94a3b8" },
} as const;

export type EntryKind = keyof typeof ENTRY_KINDS;
export const ENTRY_KIND_IDS = Object.keys(ENTRY_KINDS) as [EntryKind, ...EntryKind[]];

export function kindInfo(kind: EntryKind) {
  return ENTRY_KINDS[kind] ?? ENTRY_KINDS.other;
}
