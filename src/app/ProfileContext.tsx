import { createContext, useContext } from "react";
import type { Profile } from "../shared/schema";

export type ProfileContextValue = {
  profile: Profile;
  mediaUrl: (src: string) => string;
};

export const ProfileContext = createContext<ProfileContextValue | null>(null);

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("useProfile must be used inside a profile page");
  return value;
}
