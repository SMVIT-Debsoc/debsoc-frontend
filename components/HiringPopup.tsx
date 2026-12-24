"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ArrowLeft, Megaphone, X } from "lucide-react";
import { useResolvedTheme } from "@/lib/client/use-resolved-theme";
import {
  RECRUITMENT_POPUP_DELAY_MS,
  isRecruitmentPopupHidden,
} from "@/lib/recruitment/config";
import { dismissPopup, isPopupDismissed } from "@/lib/recruitment/popup-dismissal";
import {
  EMPTY_RECRUITMENT_VALUES,
  RecruitmentForm,
  type RecruitmentFormValues,
} from "@/components/recruitment/RecruitmentForm";
import { RecruitmentSuccess } from "@/components/recruitment/RecruitmentSuccess";
import { RecruitmentToaster } from "@/components/recruitment/RecruitmentToaster";

type PopupStep = "poster" | "form" | "success";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type='hidden'])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function HiringPopupInner() {
  const theme = useResolvedTheme();
  const titleId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState<PopupStep>("poster");
  const [draft, setDraft] = useState<RecruitmentFormValues>(EMPTY_RECRUITMENT_VALUES);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isPopupDismissed()) return;
    const timer = window.setTimeout(() => {
      if (!isPopupDismissed()) {
        setIsOpen(true);
      }
    }, RECRUITMENT_POPUP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => {
    if (isSubmitting) return;
    dismissPopup();
    setIsOpen(false);
  }, [isSubmitting]);

  const openFromPill = () => {
    if (step === "success") {
      setStep("poster");
      setDraft(EMPTY_RECRUITMENT_VALUES);
    }
    setIsOpen(true);
  };

  const handleSuccess = () => {
    dismissPopup();
    setDraft(EMPTY_RECRUITMENT_VALUES);
    setStep("success");
  };

  // Backdrop click closes only on "poster" and "success" steps (guard from aca19f5).
  const handleBackdropClick = () => {
    if (step === "poster" || step === "success") {
      close();
    }
  };

  // Lock body scroll and move focus into the dialog; return focus to the pill on close.
  useEffect(() => {
    if (!isOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        window.requestAnimationFrame(() => {
          pillRef.current?.focus();
        });
      }
      return;
    }

    wasOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  // Escape closes, Tab stays inside. Separate from the effect above because
  // `close` changes while submitting, and re-running that one would move focus.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusInside = dialogRef.current.contains(document.activeElement);

      if (event.shiftKey) {
        if (
          !focusInside ||
          document.activeElement === first ||
          document.activeElement === dialogRef.current
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (!focusInside || document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  return (
    <MotionConfig reducedMotion="user">
      <div className={theme === "dark" ? "dark" : undefined}>
        <RecruitmentToaster />

        <AnimatePresence>
          {isOpen ? (
            <motion.div
              key="recruitment-dialog"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={handleBackdropClick}
              className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-6"
            >
              <motion.div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                initial={{ y: 16, scale: 0.98 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 8, scale: 0.98, transition: { duration: 0.2 } }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden rounded-[var(--radius-xl)] border border-border bg-card text-foreground shadow-md focus:outline-none"
              >
                {/* Slim header */}
                <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    {step === "form" ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setStep("poster")}
                        aria-label="Back to poster"
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-md)] text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                      >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    <h2
                      id={titleId}
                      className="truncate font-display text-xl text-foreground sm:text-2xl"
                    >
                      Recruitment 2026
                    </h2>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={close}
                    aria-label="Close recruitment dialog"
                    className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Scrollable body */}
                <div
                  ref={bodyRef}
                  className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
                >
                  <AnimatePresence
                    mode="wait"
                    initial={false}
                    onExitComplete={() => {
                      if (bodyRef.current) {
                        bodyRef.current.scrollTop = 0;
                      }
                      // The old step is still mounted here, so focus inside the body
                      // is about to be lost. The success step focuses its own heading.
                      const active = document.activeElement;
                      if (
                        step !== "success" &&
                        (!dialogRef.current?.contains(active) || bodyRef.current?.contains(active))
                      ) {
                        dialogRef.current?.focus();
                      }
                    }}
                  >
                    {step === "poster" ? (
                      <motion.div
                        key="popup-poster"
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 12 }}
                        transition={{ duration: 0.2 }}
                        className="space-y-4"
                      >
                        <div className="overflow-hidden rounded-[var(--radius-lg)] border border-border bg-muted">
                          <Image
                            src="/recruitment-2026.png"
                            alt="SMVIT DebSoc Recruitment 2026 poster"
                            width={1131}
                            height={1600}
                            sizes="(max-width: 640px) 100vw, 512px"
                            className="max-h-[60dvh] w-full object-contain"
                          />
                        </div>

                        <div className="flex flex-col gap-2.5">
                          <button
                            type="button"
                            onClick={() => setStep("form")}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                          >
                            Apply now
                          </button>

                          {/* Root layout is force-dynamic, so Next does not prefetch this route by default. */}
                          <Link
                            href="/recruit"
                            prefetch={true}
                            onClick={() => dismissPopup()}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                          >
                            Open the full page
                          </Link>
                        </div>
                      </motion.div>
                    ) : null}

                    {step === "form" ? (
                      <motion.div
                        key="popup-form"
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.2 }}
                      >
                        <RecruitmentForm
                          source="popup"
                          initialValues={draft}
                          onValuesChange={setDraft}
                          onSubmittingChange={setIsSubmitting}
                          onSuccess={handleSuccess}
                        />
                      </motion.div>
                    ) : null}

                    {step === "success" ? (
                      <motion.div
                        key="popup-success"
                        initial={{ opacity: 0, x: 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -12 }}
                        transition={{ duration: 0.2 }}
                      >
                        <RecruitmentSuccess onDone={close} doneLabel="Close" />
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </motion.div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {!isOpen ? (
          <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[900]">
            <button
              ref={pillRef}
              type="button"
              onClick={openFromPill}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <Megaphone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>Recruitment Open — Apply</span>
            </button>
          </div>
        ) : null}
      </div>
    </MotionConfig>
  );
}

export default function HiringPopup() {
  const pathname = usePathname();
  if (isRecruitmentPopupHidden(pathname)) {
    return null;
  }
  return <HiringPopupInner />;
}
