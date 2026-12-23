"use client";

import { Toaster } from "react-hot-toast";

// A dedicated toasterId is needed because /session and /debate-timer mount
// their own default Toaster and would otherwise show every toast twice.
export function RecruitmentToaster() {
  return (
    <Toaster
      toasterId="recruitment"
      position="top-center"
      containerStyle={{ zIndex: 1100 }}
      toastOptions={{
        style: {
          background: "var(--popover)",
          color: "var(--popover-foreground)",
          border: "1px solid var(--border)",
        },
      }}
    />
  );
}
