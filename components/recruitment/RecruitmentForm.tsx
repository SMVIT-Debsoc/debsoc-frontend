"use client";

import React, { useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  ACCOMMODATION_TYPES,
  BRANCH_SUGGESTIONS,
  MAX_RECRUITMENT_ROLES,
  OFFLINE_ROUND_DATES,
  RECRUITMENT_ROLES,
  SEMESTERS,
  YES_NO,
  getFieldErrors,
  recruitmentSchema,
  type RecruitmentField,
  type RecruitmentFieldErrors,
} from "@/lib/recruitment/schema";
import { RecruitmentNotice } from "@/components/recruitment/RecruitmentNotice";

export type RecruitmentFormValues = {
  fullName: string;
  usn: string;
  semester: string;
  branch: string;
  accommodationType: string;
  inOtherClubs: string;
  otherClubs: string;
  offlineRoundAvailability: string[];
  roles: string[];
};

export const EMPTY_RECRUITMENT_VALUES: RecruitmentFormValues = {
  fullName: "",
  usn: "",
  semester: "",
  branch: "",
  accommodationType: "",
  inOtherClubs: "",
  otherClubs: "",
  offlineRoundAvailability: [],
  roles: [],
};

type RecruitmentFormProps = {
  source: "page" | "popup";
  onSuccess: () => void;
  initialValues?: RecruitmentFormValues;
  onValuesChange?: (values: RecruitmentFormValues) => void;
  onSubmittingChange?: (submitting: boolean) => void;
};

const FIELD_ORDER: RecruitmentField[] = [
  "fullName",
  "usn",
  "semester",
  "branch",
  "roles",
  "accommodationType",
  "inOtherClubs",
  "otherClubs",
  "offlineRoundAvailability",
];

type ChoicePillsProps = {
  name: RecruitmentField;
  legend: string;
  hint?: string;
  options: readonly string[];
  value: string | readonly string[];
  multiple?: boolean;
  error?: string;
  errorId: string;
  onChange: (value: string) => void;
};

function ChoicePills({
  name,
  legend,
  hint,
  options,
  value,
  multiple = false,
  error,
  errorId,
  onChange,
}: ChoicePillsProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">
        {legend}
        {hint ? (
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">{hint}</span>
        ) : null}
      </legend>
      <div className="grid grid-cols-2 gap-2.5">
        {options.map((option) => (
          <label key={option} className="relative cursor-pointer">
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={option}
              checked={multiple ? value.includes(option) : value === option}
              onChange={() => onChange(option)}
              aria-describedby={error ? errorId : undefined}
              className="peer sr-only"
            />
            <span className="flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-input bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors select-none hover:bg-accent hover:text-accent-foreground peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:hover:bg-primary/90 peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
              {option}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

const INPUT_BASE_CLASS =
  "min-h-11 w-full rounded-[var(--radius-md)] border border-input bg-card px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive";

export function RecruitmentForm({
  source,
  onSuccess,
  initialValues,
  onValuesChange,
  onSubmittingChange,
}: RecruitmentFormProps) {
  const baseId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const submittingRef = useRef(false);

  const [values, setValues] = useState<RecruitmentFormValues>(
    () => initialValues ?? EMPTY_RECRUITMENT_VALUES,
  );
  const [errors, setErrors] = useState<RecruitmentFieldErrors>({});
  const [roleLimitWarning, setRoleLimitWarning] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateField = <K extends keyof RecruitmentFormValues>(
    field: K,
    nextValue: RecruitmentFormValues[K],
  ) => {
    setSubmitError(null);
    const next: RecruitmentFormValues = { ...values, [field]: nextValue };
    if (field === "inOtherClubs" && nextValue === "No") {
      next.otherClubs = "";
    }
    setValues(next);
    onValuesChange?.(next);

    setErrors((prev) => {
      if (!prev[field] && !(field === "inOtherClubs" && nextValue === "No" && prev.otherClubs)) {
        return prev;
      }
      const nextErrors = { ...prev };
      delete nextErrors[field];
      if (field === "inOtherClubs" && nextValue === "No") {
        delete nextErrors.otherClubs;
      }
      return nextErrors;
    });
  };

  const focusFirstInvalidField = (fieldErrors: RecruitmentFieldErrors) => {
    const form = formRef.current;
    if (!form) return;

    const firstField = FIELD_ORDER.find((field) => Boolean(fieldErrors[field]));
    if (!firstField) return;

    const element = form.elements.namedItem(firstField);
    if (!element) return;

    if (element instanceof HTMLElement) {
      element.focus();
      return;
    }

    if ("length" in element && element.length > 0) {
      const firstChoice = element[0];
      if (firstChoice instanceof HTMLElement) {
        firstChoice.focus();
      }
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;
    setSubmitError(null);

    const parsed = recruitmentSchema.safeParse({
      ...values,
      source,
    });

    if (!parsed.success) {
      const fieldErrors = getFieldErrors(parsed.error);
      setErrors(fieldErrors);
      focusFirstInvalidField(fieldErrors);
      toast.error("Please check the highlighted fields.", {
        toasterId: "recruitment",
      });
      return;
    }

    const setSubmitting = (submitting: boolean) => {
      submittingRef.current = submitting;
      setIsSubmitting(submitting);
      onSubmittingChange?.(submitting);
    };

    setSubmitting(true);
    try {
      const response = await fetch("/api/applicants", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed.data),
        // Older phone browsers have no AbortSignal.timeout; the server has its own limit.
        signal: AbortSignal.timeout?.(30000),
      });

      const payload = (await response.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        fieldErrors?: RecruitmentFieldErrors;
      } | null;

      if (!response.ok) {
        if (response.status === 400 && payload?.fieldErrors) {
          setErrors(payload.fieldErrors);
          focusFirstInvalidField(payload.fieldErrors);
          toast.error(payload.message || "Please check the highlighted fields.", {
            toasterId: "recruitment",
          });
        } else {
          const message =
            payload?.message ||
            "Something went wrong. Please check your connection and try again.";
          setSubmitError(message);
          toast.error(message, { toasterId: "recruitment" });
        }
        setSubmitting(false);
        return;
      }

      // The form itself stays locked: it is still on screen during its exit
      // animation, and a second click there would send a duplicate.
      onSubmittingChange?.(false);
      toast.success("Application submitted!", { toasterId: "recruitment" });
      onSuccess();
    } catch {
      setSubmitting(false);
      const message =
        "Something went wrong. Please check your connection and try again.";
      setSubmitError(message);
      toast.error(message, { toasterId: "recruitment" });
    }
  };

  const fullNameId = `${baseId}-fullName`;
  const usnId = `${baseId}-usn`;
  const semesterId = `${baseId}-semester`;
  const branchId = `${baseId}-branch`;
  const branchListId = `${baseId}-branch-list`;
  const otherClubsId = `${baseId}-otherClubs`;

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      className="space-y-5 [color-scheme:light] dark:[color-scheme:dark]"
    >
      <RecruitmentNotice />

      <p className="text-xs text-muted-foreground">All fields are required.</p>

      {/* Full Name */}
      <div className="space-y-1.5">
        <label htmlFor={fullNameId} className="block text-sm font-medium text-foreground">
          Full Name
        </label>
        <input
          id={fullNameId}
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Aarav Sharma"
          value={values.fullName}
          onChange={(e) => updateField("fullName", e.target.value)}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? `${fullNameId}-error` : undefined}
          className={INPUT_BASE_CLASS}
        />
        {errors.fullName ? (
          <p id={`${fullNameId}-error`} role="alert" className="text-xs text-destructive">
            {errors.fullName}
          </p>
        ) : null}
      </div>

      {/* USN + Semester */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={usnId} className="block text-sm font-medium text-foreground">
            USN
          </label>
          <input
            id={usnId}
            name="usn"
            type="text"
            placeholder="1MV23CS001"
            autoCapitalize="characters"
            spellCheck={false}
            value={values.usn}
            onChange={(e) => updateField("usn", e.target.value)}
            aria-invalid={Boolean(errors.usn)}
            aria-describedby={errors.usn ? `${usnId}-error` : undefined}
            className={`${INPUT_BASE_CLASS} uppercase placeholder:normal-case`}
          />
          {errors.usn ? (
            <p id={`${usnId}-error`} role="alert" className="text-xs text-destructive">
              {errors.usn}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={semesterId} className="block text-sm font-medium text-foreground">
            Semester
          </label>
          <div className="relative">
            <select
              id={semesterId}
              name="semester"
              value={values.semester}
              onChange={(e) => updateField("semester", e.target.value)}
              aria-invalid={Boolean(errors.semester)}
              aria-describedby={errors.semester ? `${semesterId}-error` : undefined}
              className={`${INPUT_BASE_CLASS} appearance-none pr-10`}
            >
              <option value="">Select semester</option>
              {SEMESTERS.map((sem) => (
                <option key={sem} value={sem}>
                  {sem} Semester
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
          {errors.semester ? (
            <p id={`${semesterId}-error`} role="alert" className="text-xs text-destructive">
              {errors.semester}
            </p>
          ) : null}
        </div>
      </div>

      {/* Branch */}
      <div className="space-y-1.5">
        <label htmlFor={branchId} className="block text-sm font-medium text-foreground">
          Branch
        </label>
        <input
          id={branchId}
          name="branch"
          type="text"
          list={branchListId}
          placeholder="CSE"
          value={values.branch}
          onChange={(e) => updateField("branch", e.target.value)}
          aria-invalid={Boolean(errors.branch)}
          aria-describedby={errors.branch ? `${branchId}-error` : undefined}
          className={INPUT_BASE_CLASS}
        />
        <datalist id={branchListId}>
          {BRANCH_SUGGESTIONS.map((branch) => (
            <option key={branch} value={branch} />
          ))}
        </datalist>
        {errors.branch ? (
          <p id={`${branchId}-error`} role="alert" className="text-xs text-destructive">
            {errors.branch}
          </p>
        ) : null}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">Roles you are applying for</legend>
        <p id={`${baseId}-roles-hint`} className="text-xs text-muted-foreground">
          Choose up to two roles. You can&apos;t choose more than two.
        </p>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {RECRUITMENT_ROLES.map((role) => {
            const isSelected = values.roles.includes(role);
            const isBlocked = !isSelected && values.roles.length >= MAX_RECRUITMENT_ROLES;
            return (
              <label key={role} className="relative cursor-pointer">
                <input
                  type="checkbox"
                  name="roles"
                  value={role}
                  checked={isSelected}
                  aria-disabled={isBlocked ? true : undefined}
                  onChange={(event) => {
                    if (event.target.checked && values.roles.length >= MAX_RECRUITMENT_ROLES) {
                      setRoleLimitWarning(true);
                      return;
                    }
                    setRoleLimitWarning(false);
                    updateField(
                      "roles",
                      event.target.checked
                        ? [...values.roles, role]
                        : values.roles.filter((selected) => selected !== role),
                    );
                  }}
                  aria-describedby={
                    errors.roles
                      ? `${baseId}-roles-hint ${baseId}-roles-error`
                      : `${baseId}-roles-hint`
                  }
                  className="peer sr-only"
                />
                <span className="flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-input bg-card px-4 py-2 text-center text-sm font-medium text-foreground transition-colors hover:bg-accent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-aria-disabled:cursor-not-allowed peer-aria-disabled:opacity-50 peer-aria-disabled:hover:bg-card peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                  {role}
                </span>
              </label>
            );
          })}
        </div>
        {roleLimitWarning && !errors.roles ? (
          <p role="alert" className="text-xs text-destructive">
            You can choose only two roles. Untick one to pick another.
          </p>
        ) : null}
        {errors.roles ? <p id={`${baseId}-roles-error`} role="alert" className="text-xs text-destructive">{errors.roles}</p> : null}
      </fieldset>

      {/* Hostelite / Day Scholar */}
      <ChoicePills
        name="accommodationType"
        legend="Hostelite / Day Scholar"
        options={ACCOMMODATION_TYPES}
        value={values.accommodationType}
        error={errors.accommodationType}
        errorId={`${baseId}-accommodationType-error`}
        onChange={(next) => updateField("accommodationType", next)}
      />

      {/* Other clubs */}
      <ChoicePills
        name="inOtherClubs"
        legend="Are you part of any other clubs?"
        options={YES_NO}
        value={values.inOtherClubs}
        error={errors.inOtherClubs}
        errorId={`${baseId}-inOtherClubs-error`}
        onChange={(next) => updateField("inOtherClubs", next)}
      />

      <AnimatePresence initial={false}>
        {values.inOtherClubs === "Yes" ? (
          <motion.div
            key="other-clubs-field"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="-mx-1 overflow-hidden px-1"
          >
            <div className="space-y-1.5 py-1">
              <label htmlFor={otherClubsId} className="block text-sm font-medium text-foreground">
                If yes, specify which clubs
              </label>
              <input
                id={otherClubsId}
                name="otherClubs"
                type="text"
                placeholder="IEEE, Robotics Club"
                value={values.otherClubs}
                onChange={(e) => updateField("otherClubs", e.target.value)}
                aria-invalid={Boolean(errors.otherClubs)}
                aria-describedby={errors.otherClubs ? `${otherClubsId}-error` : undefined}
                className={INPUT_BASE_CLASS}
              />
              {errors.otherClubs ? (
                <p id={`${otherClubsId}-error`} role="alert" className="text-xs text-destructive">
                  {errors.otherClubs}
                </p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Availability for offline rounds */}
      <ChoicePills
        name="offlineRoundAvailability"
        legend="Availability for offline rounds"
        hint="Select one or both"
        multiple
        options={OFFLINE_ROUND_DATES}
        value={values.offlineRoundAvailability}
        error={errors.offlineRoundAvailability}
        errorId={`${baseId}-offlineRoundAvailability-error`}
        onChange={(option) => {
          const current = values.offlineRoundAvailability;
          const next = current.includes(option)
            ? current.filter((date) => date !== option)
            : OFFLINE_ROUND_DATES.filter((date) => date === option || current.includes(date));
          updateField("offlineRoundAvailability", next);
        }}
      />

      {submitError ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
        >
          {submitError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Submitting…</span>
          </>
        ) : (
          "Submit application"
        )}
      </button>
    </form>
  );
}
