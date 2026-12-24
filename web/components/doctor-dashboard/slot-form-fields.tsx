"use client";

import type { ConsultationMode } from "@/lib/doctor-verification-types";
import {
  getDhakaTodayDateString,
  SLOT_FEE_MAX_BDT,
  SLOT_FEE_MIN_BDT,
  type SlotFormValues,
} from "@/lib/slot-types";

const selectClassName =
  "flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";

type SlotFormFieldsProps = {
  idPrefix: string;
  values: SlotFormValues;
  errors: Record<string, string>;
  allowedModes: readonly ConsultationMode[];
  clinicAffiliation: string | null;
  disabled?: boolean;
  onChange: (patch: Partial<SlotFormValues>) => void;
};

export function SlotFormFields({
  idPrefix,
  values,
  errors,
  allowedModes,
  clinicAffiliation,
  disabled = false,
  onChange,
}: SlotFormFieldsProps) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-date`}
            className="block text-sm font-semibold text-foreground"
          >
            Date (Asia/Dhaka)
          </label>
          <input
            id={`${idPrefix}-date`}
            name="date"
            type="date"
            min={getDhakaTodayDateString()}
            value={values.date}
            disabled={disabled}
            onChange={(event) => onChange({ date: event.target.value })}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={
              errors.date ? `${idPrefix}-date-error` : undefined
            }
            className="flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm"
          />
          {errors.date && (
            <p
              id={`${idPrefix}-date-error`}
              className="text-sm leading-6 text-destructive"
            >
              {errors.date}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-fee`}
            className="block text-sm font-semibold text-foreground"
          >
            Consultation fee (BDT)
          </label>
          <input
            id={`${idPrefix}-fee`}
            name="fee"
            type="number"
            inputMode="decimal"
            min={SLOT_FEE_MIN_BDT}
            max={SLOT_FEE_MAX_BDT}
            step="0.01"
            placeholder="e.g. 1500.00"
            value={values.fee}
            disabled={disabled}
            onChange={(event) => onChange({ fee: event.target.value })}
            aria-invalid={Boolean(errors.feeMinor)}
            aria-describedby={
              errors.feeMinor ? `${idPrefix}-fee-error` : undefined
            }
            className="flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm"
          />
          {errors.feeMinor && (
            <p
              id={`${idPrefix}-fee-error`}
              className="text-sm leading-6 text-destructive"
            >
              {errors.feeMinor}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-start-time`}
            className="block text-sm font-semibold text-foreground"
          >
            Start time (Dhaka)
          </label>
          <input
            id={`${idPrefix}-start-time`}
            name="startTime"
            type="time"
            value={values.startTime}
            disabled={disabled}
            onChange={(event) => onChange({ startTime: event.target.value })}
            aria-invalid={Boolean(errors.startTime)}
            aria-describedby={
              errors.startTime ? `${idPrefix}-start-time-error` : undefined
            }
            className="flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm"
          />
          {errors.startTime && (
            <p
              id={`${idPrefix}-start-time-error`}
              className="text-sm leading-6 text-destructive"
            >
              {errors.startTime}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-end-time`}
            className="block text-sm font-semibold text-foreground"
          >
            End time (Dhaka)
          </label>
          <input
            id={`${idPrefix}-end-time`}
            name="endTime"
            type="time"
            value={values.endTime}
            disabled={disabled}
            onChange={(event) => onChange({ endTime: event.target.value })}
            aria-invalid={Boolean(errors.endTime)}
            aria-describedby={
              errors.endTime ? `${idPrefix}-end-time-error` : undefined
            }
            className="flex h-12 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm"
          />
          {errors.endTime && (
            <p
              id={`${idPrefix}-end-time-error`}
              className="text-sm leading-6 text-destructive"
            >
              {errors.endTime}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor={`${idPrefix}-mode`}
          className="block text-sm font-semibold text-foreground"
        >
          Consultation mode
        </label>
        <select
          id={`${idPrefix}-mode`}
          name="mode"
          value={values.mode}
          disabled={disabled}
          onChange={(event) =>
            onChange({ mode: event.target.value as ConsultationMode })
          }
          aria-invalid={Boolean(errors.mode)}
          aria-describedby={
            errors.mode ? `${idPrefix}-mode-error` : `${idPrefix}-clinic-hint`
          }
          className={selectClassName}
        >
          {allowedModes.map((mode) => {
            const unavailable = mode === "In-Person" && !clinicAffiliation;
            return (
              <option key={mode} value={mode} disabled={unavailable}>
                {mode}
                {unavailable ? " (clinic affiliation required)" : ""}
              </option>
            );
          })}
        </select>
        <p
          id={`${idPrefix}-clinic-hint`}
          className="text-xs leading-5 text-muted-foreground"
        >
          Clinic affiliation comes from your approved profile:{" "}
          {clinicAffiliation ??
            "none configured. Online slots can still be scheduled without a clinic; In-Person slots require one."}
        </p>
        {errors.mode && (
          <p
            id={`${idPrefix}-mode-error`}
            className="text-sm leading-6 text-destructive"
          >
            {errors.mode}
          </p>
        )}
      </div>
    </div>
  );
}
