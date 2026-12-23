"use client";

import { useLayoutEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useResolvedTheme } from "@/lib/client/use-resolved-theme";
import { dismissPopup } from "@/lib/recruitment/popup-dismissal";
import { RecruitmentForm } from "@/components/recruitment/RecruitmentForm";
import { RecruitmentSuccess } from "@/components/recruitment/RecruitmentSuccess";
import { RecruitmentToaster } from "@/components/recruitment/RecruitmentToaster";

export function RecruitmentPanel() {
  const theme = useResolvedTheme();
  const [submitted, setSubmitted] = useState(false);

  // Sync theme class on client-side navigation into /recruit.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleSuccess = () => {
    dismissPopup();
    setSubmitted(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <RecruitmentToaster />
      <AnimatePresence mode="wait" initial={false}>
        {!submitted ? (
          <motion.div
            key="recruitment-form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <RecruitmentForm source="page" onSuccess={handleSuccess} />
          </motion.div>
        ) : (
          <motion.div
            key="recruitment-success"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <RecruitmentSuccess />
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
