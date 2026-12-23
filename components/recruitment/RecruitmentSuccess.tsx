"use client";

import { useEffect, useRef } from "react";
import { Check, ExternalLink } from "lucide-react";
import { RECRUITMENT_WHATSAPP_URL } from "@/lib/recruitment/config";
import { RecruitmentNotice } from "@/components/recruitment/RecruitmentNotice";

type RecruitmentSuccessProps = {
  onDone?: () => void;
  doneLabel?: string;
};

export function RecruitmentSuccess({
  onDone,
  doneLabel = "Done",
}: RecruitmentSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div role="status" className="space-y-5 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
        <Check className="h-6 w-6" aria-hidden="true" />
      </div>

      <div className="space-y-1.5">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-2xl sm:text-3xl text-foreground focus:outline-none"
        >
          You&apos;re in the running!
        </h2>
        <p className="font-serif text-sm sm:text-base text-muted-foreground">
          We&apos;ve received your application. We&apos;ll be in touch about the offline rounds.
        </p>
      </div>

      <div className="text-left">
        <RecruitmentNotice />
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <a
          href={RECRUITMENT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span>Join the WhatsApp community</span>
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>

        {onDone ? (
          <button
            type="button"
            onClick={onDone}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {doneLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
