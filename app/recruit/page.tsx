import Image from "next/image";
import Footer from "@/components/Footer";
import { InlineScript } from "@/components/InlineScript";
import { RecruitmentPanel } from "@/components/recruitment/RecruitmentPanel";
import { ElegantShape } from "@/components/ui/shape-landing-hero";
import { buildPublicPageMetadata } from "@/lib/seo";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

export const metadata = buildPublicPageMetadata({
  title: "Recruitments",
  description:
    "Apply to join the SMVIT Debating Society (DebSoc) for 2026 recruitments.",
  path: "/recruit",
});

export default function RecruitPage() {
  return (
    <>
      <InlineScript html={THEME_INIT_SCRIPT} />
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-foreground">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <ElegantShape
            still
            delay={0.2}
            width={520}
            height={120}
            rotate={12}
            gradient="from-primary/15"
            className="left-[-12%] top-[14%] md:left-[-6%]"
          />
          <ElegantShape
            still
            delay={0.4}
            width={420}
            height={100}
            rotate={-14}
            gradient="from-primary/10"
            className="right-[-10%] top-[62%] md:right-[-4%]"
          />
          <ElegantShape
            still
            delay={0.3}
            width={240}
            height={70}
            rotate={18}
            gradient="from-accent/25"
            className="bottom-[8%] left-[6%]"
          />
        </div>

        <main className="relative z-10 flex-1 px-4 pb-16 pt-24 sm:px-6 md:pt-28">
          <div className="border border-border bg-card shadow-sm mx-auto w-full max-w-xl rounded-[var(--radius-xl)] p-5 sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Image
                      src="/logo.png"
                      alt="SMVIT DebSoc Logo"
                      width={972}
                      height={1190}
                      className="h-auto w-7 object-contain"
                    />
                    <span>SMVIT DebSoc</span>
                  </div>
                  <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    Recruitment 2026
                  </span>
                </div>

                <h1 className="font-display text-3xl text-foreground sm:text-4xl">
                  Join the Debate Society
                </h1>
                <p className="font-serif text-sm text-muted-foreground sm:text-base">
                  Register below for the upcoming offline recruitment rounds.
                </p>
              </div>

              <a
                href="/recruitment-2026.png"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View Recruitment 2026 poster in a new tab"
                className="shrink-0 overflow-hidden rounded-[var(--radius-md)] border border-border bg-muted transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <Image
                  src="/recruitment-2026.png"
                  alt="SMVIT DebSoc Recruitment 2026 poster"
                  width={1131}
                  height={1600}
                  sizes="96px"
                  className="h-auto w-[88px] object-cover"
                />
              </a>
            </div>

            <RecruitmentPanel />
          </div>
        </main>

        <Footer />
      </div>
    </>
  );
}
