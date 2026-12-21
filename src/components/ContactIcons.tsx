/**
 * Line icons for contact buttons. Paths adapted from Lucide (lucide.dev, ISC licence),
 * drawn with the current text colour so they follow the theme.
 */
const common = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function MailIcon({ size = 48 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <rect x="2" y="4" width="20" height="16" rx="1.5" />
      <path d="m22 6-10 7L2 6" />
    </svg>
  );
}

export function LinkedInIcon({ size = 48 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <rect x="2" y="2" width="20" height="20" rx="1.5" />
      <path d="M7.5 10v7M7.5 7v.01M11.5 17v-7M11.5 13.5a3 3 0 0 1 6 0V17" />
    </svg>
  );
}

export function GitHubIcon({ size = 48 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

export function PhoneIcon({ size = 48 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

export function LinkIcon({ size = 48 }: { size?: number }) {
  return (
    <svg {...common} width={size} height={size}>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </svg>
  );
}
