import { z } from "zod";
import { ENTRY_KIND_IDS } from "../entryKinds.ts";

/** "YYYY" or "YYYY-MM". */
const yearMonth = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, "Use YYYY or YYYY-MM");

export const SparStorySchema = z.object({
  situation: z.string(),
  problem: z.string(),
  action: z.string(),
  result: z.string(),
  /** Hash of the inputs the story was written from, so stale stories can be regenerated. */
  generatedFrom: z.string().optional(),
  updatedAt: z.string().optional(),
});

/** Little pictures of the robot host doing the work, used on the voyage's scrolls. */
export const VIGNETTES = ["wave", "teach", "chart", "build", "code", "present", "study", "play"] as const;
/** Drawn landmarks for the voyage's landing scenes. Generic shapes, so any profile can reuse them. */
export const LANDMARK_KINDS = [
  "twin-towers",
  "gothic-tower",
  "dome",
  "capitol",
  "spires",
  "meeting-house",
  "field",
  "streetcar",
  "substation",
  "skyline",
] as const;

export const BulletSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  /** The voyage picture for this bullet. Picked from the words when not set. */
  vignette: z.enum(VIGNETTES).optional(),
  /** Skills gained or used, shown in bold at the top of the bullet's voyage scroll. */
  skills: z.array(z.string().min(1).max(40)).max(5).optional(),
  story: SparStorySchema.optional(),
  /** Extra detail the owner gave (e.g. in Studio chat), used when writing the story. */
  notes: z.string().optional(),
});

export const MediaSchema = z.object({
  id: z.string().min(1),
  type: z.enum(["image", "video", "article", "link"]),
  /** A URL, or a path relative to the profile folder such as "media/photo.jpg". */
  src: z.string().min(1),
  caption: z.string().optional(),
  /** For articles and links: a short summary of the page, used when writing stories. */
  summary: z.string().optional(),
  /** Who took the photo, for photos that aren't the owner's (e.g. from Wikimedia Commons). */
  credit: z.string().max(120).optional(),
  /** The photo's license, e.g. "CC BY-SA 4.0" or "Public domain". */
  license: z.string().max(60).optional(),
  /** Where the photo came from, linked from the credit line. */
  sourceUrl: z.string().url().optional(),
  /** A fuller image shown when this one is clicked, e.g. the whole poster behind a cropped "before and after". */
  full: z.string().min(1).optional(),
});

export const LocationSchema = z.object({
  label: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const EntrySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(ENTRY_KIND_IDS),
  title: z.string().min(1),
  org: z.string().min(1),
  location: LocationSchema,
  start: yearMonth,
  /** Omit or null for "Present". */
  end: yearMonth.nullable().optional(),
  /** End date shown with a prefix, e.g. "Expected". */
  endLabel: z.string().optional(),
  summary: z.string().optional(),
  bullets: z.array(BulletSchema).default([]),
  whyStarted: z.string().optional(),
  whyLeft: z.string().optional(),
  /** One thing the person took away from this place. Ends each stop of the book's journey. */
  learned: z.string().optional(),
  /** Heading over `learned`, e.g. "One thing that stuck with me". Defaults to the book's. */
  learnedTitle: z.string().max(60).optional(),
  media: z.array(MediaSchema).default([]),
  /** The organisation's logo: a URL or a path like "media/logos/yale.png". A monogram is shown until there is one. */
  logo: z.string().optional(),
  /** Letters for the seal when there's no logo (defaults to the org's initials), e.g. "TFA". */
  monogram: z.string().max(4).optional(),
  /** How this stop looks on the voyage. All optional. */
  voyage: z
    .object({
      /** The one building or sight that says "you're here", e.g. { kind: "dome", label: "Galway Cathedral" }. */
      landmark: z.object({ kind: z.enum(LANDMARK_KINDS), label: z.string().max(60) }).optional(),
      /** Sky colour for the landing scene, e.g. "#f6a35c". */
      sky: z.string().optional(),
      /** Extra "What I did" lines shown only on the site's voyage, never on the résumé. */
      highlights: z.array(z.string().min(1)).max(6).optional(),
      /** Extra skills gained, shown only on the voyage. */
      skills: z.array(z.string().min(1).max(40)).max(6).optional(),
      /**
       * Site only: how this stop led to the next, said by the museum's guide (Robot Bobby) in the
       * first person, e.g. "This got me curious about data science, so I joined Flatiron School."
       */
      bridge: z.string().min(1).max(280).optional(),
      /**
       * Site only: a fun fact about something learned here, said by the museum guide after
       * "This is X." with a conversational lead-in ("One fun tidbit about this place: …"),
       * in the first person, e.g. "I can now read a little Luganda."
       */
      funFact: z.string().min(1).max(280).optional(),
      /** Site only: the lead-in said before `funFact`, instead of the rotating ones. "" says the fun fact with no lead-in. */
      funFactLead: z.string().max(80).optional(),
      /**
       * Site only: the museum display's "What I did" lines, in order, used instead of the
       * highlights and bullets there. The résumé keeps its own bullets.
       */
      lines: z.array(z.string().min(1).max(300)).max(6).optional(),
      /** Site only: projects to link from this stop, e.g. a GitHub repo or a live site. */
      projects: z
        .array(
          z.object({
            title: z.string().min(1).max(60),
            url: z.string().url(),
            /** One short line on what it is. */
            note: z.string().max(120).optional(),
          }),
        )
        .max(4)
        .optional(),
      /** Heading over the projects, e.g. "Entrepreneurial Experience". Defaults to "Projects". */
      projectsLabel: z.string().min(1).max(40).optional(),
      /**
       * Site only: a small chart for the museum wall, for stops without photos of their own.
       * "stats" shows big numbers from the bullets; "recloser" draws how a smart recloser works.
       * Only use numbers the bullets already state.
       */
      chart: z
        .object({
          kind: z.enum(["stats", "recloser"]),
          title: z.string().min(1).max(60),
          stats: z
            .array(z.object({ value: z.string().min(1).max(12), label: z.string().min(1).max(48) }))
            .max(4)
            .default([]),
        })
        .optional(),
    })
    .optional(),
});

export const SkillGroupSchema = z.object({
  label: z.string().min(1),
  items: z.array(z.string()),
});

/** A project of its own (not tied to one job), e.g. an AI tool, shown near the top of the résumé. */
export const ProjectSchema = z.object({
  title: z.string().min(1).max(80),
  /** One résumé-style line on what was built and why it matters. */
  description: z.string().min(1).max(300),
  tools: z.array(z.string().min(1).max(40)).max(8).default([]),
  url: z.string().url().optional(),
});

export const PhilosophySchema = z.object({
  question: z.string().min(1),
  answer: z.string(),
});

export const LinkSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
  /** One short line shown under the label, e.g. "Professional profile". Sensible defaults for LinkedIn and GitHub. */
  description: z.string().optional(),
});

/** One slide in the home page showcase: a skill, the project that proves it, a photo and a link. */
export const ShowcaseItemSchema = z.object({
  id: z.string().min(1),
  /** The skill, phrased the same way on every slide, e.g. "Developing AI Applications". */
  skill: z.string().min(1),
  project: z.string().min(1),
  description: z.string().optional(),
  /** A URL, or a path relative to the profile folder such as "media/uganda-grant.jpg". Optional until the photo exists. */
  image: z.string().optional(),
  imageAlt: z.string().optional(),
  /** Links the slide to an entry, so "Read the story" can show its SPAR stories. */
  entryId: z.string().optional(),
  /** An outside link, e.g. a live project. */
  link: LinkSchema.optional(),
});

/** The home page: a one-line statement of who the person is, plus a showcase carousel. */
export const HomeSchema = z.object({
  /** Shown as the headline, followed by a rotating focus area, e.g. "…community development through" + "energy". */
  statement: z.string().min(1),
  focusAreas: z.array(z.string().min(1)).max(8).default([]),
  intro: z.string().optional(),
  /** "About me" paragraphs. */
  about: z.array(z.string().min(1)).default([]),
  /** Headshot for the About section: a URL or "media/headshot.jpg". */
  portrait: z.string().optional(),
  showcase: z.array(ShowcaseItemSchema).max(8).default([]),
});

export const ProfileSchema = z.object({
  handle: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Handle must be lowercase words joined by dashes"),
  name: z.string().min(1),
  /** What people call you, used in friendly spots like "Hi, I'm …". Defaults to the first name. */
  preferredName: z.string().optional(),
  headline: z.string(),
  location: z.string().optional(),
  tagline: z.string().optional(),
  summary: z.string().optional(),
  email: z.string().optional(),
  /** Off unless the owner adds it: resume import never fills it in. */
  phone: z.string().optional(),
  links: z.array(LinkSchema).default([]),
  /** Path relative to the profile folder, e.g. "media/resume.pdf". */
  resumePdf: z.string().optional(),
  /** An image of the resume's first page, shown beside the download link, e.g. "media/resume-preview.jpg". */
  resumePreview: z.string().optional(),
  theme: z.object({ accent: z.string().optional() }).default({}),
  entries: z.array(EntrySchema),
  skills: z.array(SkillGroupSchema).default([]),
  /** Standalone projects, listed after the summary on the résumé page. */
  projects: z.array(ProjectSchema).max(6).default([]),
  /** Heading for them; defaults to "Projects". */
  projectsLabel: z.string().min(1).max(40).optional(),
  philosophy: z.array(PhilosophySchema).max(10).default([]),
  home: HomeSchema.optional(),
  /** The storybook landing page. Title defaults to the display name; photo to the home portrait. */
  book: z
    .object({
      title: z.string().optional(),
      subtitle: z.string().optional(),
      photo: z.string().optional(),
      /** Default heading over each chapter's `learned` line. */
      learnedTitle: z.string().max(60).optional(),
      /** The first pages after the cover: a quick hello, what drives the person and what they focus on. */
      about: z
        .object({
          title: z.string().default("About Me"),
          /** A short blurb (paragraphs separated by a blank line). */
          text: z.string(),
          passion: z.string().optional(),
          focus: z.string().optional(),
          /** A few short tags shown under the focus, e.g. "Renewable energy". */
          focusTags: z.array(z.string()).max(8).default([]),
        })
        .optional(),
      /** The closing chapter: where the person hopes to go next. */
      nextSteps: z
        .object({
          title: z.string().default("Next Steps on the Journey"),
          /** A short paragraph (or two, separated by a blank line). */
          text: z.string(),
          /** What they want to work on, one line each. */
          goals: z.array(z.string()).default([]),
          /** A last line inviting the reader to get in touch. */
          closing: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export type SparStory = z.infer<typeof SparStorySchema>;
export type Bullet = z.infer<typeof BulletSchema>;
export type Media = z.infer<typeof MediaSchema>;
export type Entry = z.infer<typeof EntrySchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type ShowcaseItem = z.infer<typeof ShowcaseItemSchema>;

/** Validates a raw profile and returns readable error lines on failure. */
export function parseProfile(raw: unknown):
  | { ok: true; profile: Profile }
  | { ok: false; errors: string[] } {
  const result = ProfileSchema.safeParse(raw);
  if (result.success) {
    const ids = new Set<string>();
    const dupes = result.data.entries.map((e) => e.id).filter((id) => ids.size === ids.add(id).size);
    if (dupes.length) return { ok: false, errors: dupes.map((d) => `entries: duplicate id "${d}"`) };
    const badLinks = (result.data.home?.showcase ?? [])
      .map((item, i) => ({ item, i }))
      .filter(({ item }) => item.entryId && !ids.has(item.entryId));
    if (badLinks.length)
      return {
        ok: false,
        errors: badLinks.map(({ item, i }) => `home.showcase.${i}.entryId: no entry with id "${item.entryId}"`),
      };
    return { ok: true, profile: result.data };
  }
  return {
    ok: false,
    errors: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${plainMessage(i)}`),
  };
}

/** Friendlier wording for the most common problems; falls back to zod's message. */
function plainMessage(issue: z.core.$ZodIssue): string {
  if (issue.code === "too_small" && issue.origin === "string") return "can't be empty";
  if (issue.code === "too_big" && issue.origin === "array") return `at most ${issue.maximum} allowed`;
  if (issue.code === "invalid_type" && issue.input === undefined) return "is required";
  return issue.message;
}
