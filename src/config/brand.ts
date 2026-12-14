/**
 * White-label configuration.
 *
 * Rebrand for a new client by setting these env vars (see .env.example).
 * No code changes are needed. Every value has a safe default.
 */

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}){1,2}$/;

function readEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}

const portalName = readEnv(process.env.NEXT_PUBLIC_ACADEMY_NAME, "BrainUp Academy Test Portal");

const primaryColor = readEnv(process.env.NEXT_PUBLIC_PRIMARY_COLOR, "#1d4ed8");

export const brand = {
  /** Full academy name, used in titles, headers and emails. */
  name: portalName,
  /** The academy itself, without "Test Portal": printed on result cards. */
  academyName: readEnv(
    process.env.NEXT_PUBLIC_ACADEMY_ORG_NAME,
    portalName.replace(/\s*(test\s+)?portal$/i, "") || portalName,
  ),
  /** Short name for small screens and the PWA manifest. */
  shortName: readEnv(process.env.NEXT_PUBLIC_ACADEMY_SHORT_NAME, "BrainUp"),
  /** One-line tagline shown on the login page. */
  tagline: readEnv(
    process.env.NEXT_PUBLIC_ACADEMY_TAGLINE,
    "Your test schedule and syllabus, always up to date.",
  ),
  /** Path under /public or an absolute https URL. */
  logoUrl: readEnv(process.env.NEXT_PUBLIC_ACADEMY_LOGO_URL, "/brainup-logo.png"),
  /** Brand color as hex. Invalid values fall back to the default blue. */
  primaryColor: HEX_COLOR.test(primaryColor) ? primaryColor : "#1d4ed8",
  /** Public site URL, used for metadata and auth email redirects. */
  siteUrl: readEnv(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000").replace(/\/$/, ""),
  /** Optional support contact shown to students. */
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || null,
} as const;

/** All dates and times in the app are interpreted in this timezone. */
export const APP_TIMEZONE = "Asia/Karachi";
