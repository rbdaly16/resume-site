import type { ComponentType } from "react";
import type { Profile } from "../../src/shared/schema";
import type { Draft } from "./useDraft";
import { SetupTab } from "./tabs/SetupTab";
import { BasicsTab } from "./tabs/BasicsTab";
import { EntriesTab } from "./tabs/EntriesTab";
import { QuestionsTab } from "./tabs/QuestionsTab";
import { StoriesTab } from "./tabs/StoriesTab";

export type TabProps = { handle: string; profile: Profile; draft: Draft; ai: boolean };

/** The Studio's sections, in order. Add a section here. */
export const TABS = [
  { id: "setup", label: "Setup", Component: SetupTab },
  // Optional fine-tuning after setup:
  { id: "basics", label: "Basics", Component: BasicsTab },
  { id: "entries", label: "Entries & media", Component: EntriesTab },
  { id: "questions", label: "Questions", Component: QuestionsTab },
  { id: "stories", label: "Stories", Component: StoriesTab },
] as const satisfies readonly { id: string; label: string; Component: ComponentType<TabProps> }[];

export type TabId = (typeof TABS)[number]["id"];
