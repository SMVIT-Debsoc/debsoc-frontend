import { Info } from "lucide-react";
import { RECRUITMENT_NOTICE } from "@/lib/recruitment/config";

export function RecruitmentNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-sm text-foreground"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="leading-snug">{RECRUITMENT_NOTICE}</p>
    </div>
  );
}
