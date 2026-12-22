import type { ConsultationMode } from "@/lib/doctor-verification-types";

export type SlotStatus = "available" | "held" | "booked";

export type Slot = {
  id: string;
  doctorId: string;
  doctorName: string;
  date: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  feeMinor: number;
  currency: "BDT";
  mode: ConsultationMode;
  status: SlotStatus;
  clinicAffiliation: string | null;
  holdExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicSlot = Omit<Slot, "holdExpiresAt">;

export type SlotWriteInput = {
  date: string;
  startTime: string;
  endTime: string;
  feeMinor: number;
  mode: ConsultationMode;
};

export type SlotUpdateInput = Partial<SlotWriteInput>;

export type SlotFormValues = {
  date: string;
  startTime: string;
  endTime: string;
  fee: string;
  mode: ConsultationMode;
};

export type PublicDoctorAvailability = {
  doctor: {
    id: string;
    name: string;
    professionalName: string;
    specialtyOrDepartment: string;
    clinicAffiliation: string | null;
    city: string | null;
    modes: ConsultationMode[];
    badgeStatus: "Granted" | "NotGranted";
    demo?: boolean;
  };
  slots: PublicSlot[];
};

// Stripe test-mode probing (current FX) accepted BDT 62.00 but rejected BDT 61.00.
// Use BDT 100.00 as a stable floor above Stripe's FX-dependent minimum.
export const SLOT_FEE_MIN_BDT = 100;
export const SLOT_FEE_MAX_BDT = 500_000;
const SLOT_FEE_MIN_MINOR = SLOT_FEE_MIN_BDT * 100;
const SLOT_FEE_MAX_MINOR = SLOT_FEE_MAX_BDT * 100;

export const SLOT_STATUS_LABELS: Record<SlotStatus, string> = {
  available: "Available",
  held: "Held for checkout",
  booked: "Booked",
};

export function getSlotStatusTone(status: SlotStatus): string {
  if (status === "available") {
    return "bg-primary/10 text-primary";
  }
  if (status === "held") {
    return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "bg-muted text-muted-foreground";
}

export function formatBdtFromMinor(feeMinor: number): string {
  const amount = feeMinor / 100;
  return `BDT ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatFeeInputFromMinor(feeMinor: number): string {
  return (feeMinor / 100).toFixed(2);
}

export function parseBdtToMinor(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const [wholeRaw = "0", fractionRaw = ""] = trimmed.split(".");
  const whole = Number(wholeRaw);
  if (!Number.isSafeInteger(whole)) {
    return null;
  }

  const fraction = Number((fractionRaw + "00").slice(0, 2));
  const minor = whole * 100 + fraction;
  return Number.isSafeInteger(minor) ? minor : null;
}

const slotDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Dhaka",
});

export function formatSlotDateLabel(date: string): string {
  const parsed = new Date(`${date}T12:00:00+06:00`);
  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return slotDateFormatter.format(parsed);
}

export function formatSlotTimeRange(
  startTime: string,
  endTime: string,
): string {
  return `${startTime} – ${endTime}`;
}

const dhakaDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export function formatSlotDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return `${dhakaDateTimeFormatter.format(date)} (Dhaka)`;
}

export function getDhakaTodayDateString(now: Date = new Date()): string {
  return new Date(now.getTime() + 6 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export function isSlotPast(
  slot: Pick<Slot, "endAt">,
  now: number = Date.now(),
): boolean {
  const end = new Date(slot.endAt).getTime();
  return Number.isNaN(end) || end <= now;
}

export function describeSlotClinic(
  clinicAffiliation: string | null,
  mode: ConsultationMode,
): string {
  if (clinicAffiliation) {
    return clinicAffiliation;
  }

  if (mode === "Online") {
    return "No clinic affiliation on profile (online consultation)";
  }

  return "Clinic affiliation required on approved profile";
}

export function buildSlotWriteInput(
  values: SlotFormValues,
  allowedModes: readonly ConsultationMode[],
  clinicAffiliation: string | null,
): { input: SlotWriteInput | null; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const date = values.date.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = "Choose a valid date.";
  } else if (date < getDhakaTodayDateString()) {
    errors.date = "Choose today or a future date.";
  }

  const startTime = values.startTime.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
    errors.startTime = "Choose a valid start time.";
  }

  const endTime = values.endTime.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)) {
    errors.endTime = "Choose a valid end time.";
  } else if (!errors.startTime && endTime <= startTime) {
    errors.endTime = "End time must be after the start time.";
  }

  const feeMinor = parseBdtToMinor(values.fee);
  if (feeMinor === null) {
    errors.feeMinor = "Enter a valid BDT fee with up to two decimals.";
  } else if (
    feeMinor < SLOT_FEE_MIN_MINOR ||
    feeMinor > SLOT_FEE_MAX_MINOR
  ) {
    errors.feeMinor =
      "Consultation fee must be at least BDT 100.00 (Stripe minimum charge requirement) and no more than BDT 500,000.00.";
  }

  if (!allowedModes.includes(values.mode)) {
    errors.mode = "This consultation mode is not enabled on your profile.";
  } else if (values.mode === "In-Person" && !clinicAffiliation) {
    errors.mode =
      "Add a clinic affiliation to your approved profile before offering In-Person slots.";
  }

  if (Object.keys(errors).length > 0 || feeMinor === null) {
    return { input: null, errors };
  }

  return {
    input: {
      date,
      startTime,
      endTime,
      feeMinor,
      mode: values.mode,
    },
    errors,
  };
}
