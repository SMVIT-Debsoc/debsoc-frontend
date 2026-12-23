import type { Metadata } from "next";
import Script from "next/script";
import AmbientConstellations from "@/components/pairing/AmbientConstellations";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Script id="theme-init" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <div className="relative min-h-screen">
        <div aria-hidden="true" className="dashboard-background pointer-events-none fixed inset-0 z-0" />
        <AmbientConstellations />
        <div className="relative z-10 min-h-screen">{children}</div>
      </div>
    </>
  );
}
