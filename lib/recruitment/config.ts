export const RECRUITMENT_NOTICE =
  "The second round of interviews will take place before the externals.";

export const RECRUITMENT_WHATSAPP_URL =
  process.env.NEXT_PUBLIC_RECRUITMENT_WHATSAPP_URL?.trim() ||
  "https://chat.whatsapp.com/GszeYtwYeov2qtQ3b9qH7X";

export const RECRUITMENT_WHATSAPP_REDIRECT_SECONDS = 5;

export const RECRUITMENT_POPUP_DELAY_MS = 1200;

const HIDDEN_POPUP_PREFIXES = [
  "/recruit",
  "/dashboard",
  "/digest",
  "/login",
  "/signup",
  "/unverified",
] as const;

export function isRecruitmentPopupHidden(pathname: string | null): boolean {
  if (pathname === null) {
    return true;
  }

  return HIDDEN_POPUP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
