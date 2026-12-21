import type { Profile } from "./schema/index.ts";

/** The name to show on the site: the preferred name if set ("Bobby Daly"), otherwise the full name. */
export function displayName(profile: Pick<Profile, "name" | "preferredName">): string {
  return profile.preferredName ?? profile.name;
}

/** First word of the display name, for "Explore Bobby's world". */
export function firstName(profile: Pick<Profile, "name" | "preferredName">): string {
  return displayName(profile).split(" ")[0];
}
