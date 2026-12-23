const POPUP_DISMISSED_KEY = "debsoc-recruitment-popup-dismissed";

export function isPopupDismissed(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.sessionStorage.getItem(POPUP_DISMISSED_KEY) === "true";
  } catch {
    return false;
  }
}

export function dismissPopup(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.sessionStorage.setItem(POPUP_DISMISSED_KEY, "true");
  } catch {
    // Ignore storage access errors
  }
}
