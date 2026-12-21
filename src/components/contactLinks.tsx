import type { ReactNode } from "react";
import type { Profile } from "../shared/schema";
import { GitHubIcon, LinkIcon, LinkedInIcon, MailIcon, PhoneIcon } from "./ContactIcons";

export type ContactKind = "email" | "phone" | "linkedin" | "github" | "web";

export const CONTACT_ICONS: Record<ContactKind, (size?: number) => ReactNode> = {
  email: (size) => <MailIcon size={size} />,
  phone: (size) => <PhoneIcon size={size} />,
  linkedin: (size) => <LinkedInIcon size={size} />,
  github: (size) => <GitHubIcon size={size} />,
  web: (size) => <LinkIcon size={size} />,
};

const DESCRIPTIONS: Partial<Record<ContactKind, string>> = { linkedin: "Professional profile", github: "Code & projects" };

export type ContactItem = { kind: ContactKind; label: string; description: string; href: string; external: boolean };

function linkKind(url: string): ContactKind {
  if (/linkedin\.com/i.test(url)) return "linkedin";
  if (/github\.com/i.test(url)) return "github";
  return "web";
}

/** Every way to reach the person: a name plus one short line each (email shows the address). */
export function contactItems(profile: Profile): ContactItem[] {
  const items: ContactItem[] = [];
  if (profile.email) items.push({ kind: "email", label: "Email", description: profile.email, href: `mailto:${profile.email}`, external: false });
  if (profile.phone) items.push({ kind: "phone", label: "Phone", description: profile.phone, href: `tel:${profile.phone.replace(/[^\d+]/g, "")}`, external: false });
  for (const l of profile.links) {
    const kind = linkKind(l.url);
    let host = l.url;
    try {
      host = new URL(l.url).hostname.replace(/^www\./, "");
    } catch {
      /* keep the raw url */
    }
    items.push({ kind, label: l.label, description: l.description ?? DESCRIPTIONS[kind] ?? host, href: l.url, external: true });
  }
  return items;
}
